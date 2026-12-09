import * as THREE from 'three';
import {
  snapCurve,
  createCubicBezier,
} from '../../shared/motion-curves.js';
import {
  CURSOR_CURVES,
  makeArcControlPoint,
  evalQuadBezier,
  computeAdaptiveTiltDeg,
  evalClickScale,
  evaluateLaggedTagAnchor,
  snapToFps,
} from '../../cursor/cursor-rig.js';
import { simulateSpringTrack } from '../../shared/spring.js';
import { createOpticalPostPipeline } from '../../shared/optical-post.js';
import { COMMENTS } from './comments.js';
import {
  createCommentCardTexture,
  createCursorTexture,
  createCursorTagTexture,
  preloadAvatarImages,
} from './card-texture.js';
import { createMacroTypingStage } from './typing-stage.js';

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

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const LOCKED_INTRO_VISUAL = {
  bgColor: '#000000',
  cardScale: 2.2,
  cardCount: 20,
  cardRadius: 0,
  cardBg: '#f3f4f6',
  cardBorderColor: '#ffffff',
  cardBorderAlpha: 0,
  cardBorderWidth: 1.2,
  cardUserColor: '#6b7280',
  cardBodyColor: '#111318',
  cardMetaColor: '#7c8290',
  cardShadow: 0.45,
  cardTiltDeg: 24,
  fallSpinDeg: 28,
  macroDistortion: 0.47,
  fullDistortion: 0.35,
  macroZ: 6.2,
  fullZ: 8.5,
  cursorTagText: '守拙',
  accentBlue: '#2f81f7',
  inputTextColor: '#ffffff',
  cursorSize: 0.6,
  cursorMoveScale: 1.3,
  endMacroZ: 3.3,
  macroCenterY: -0.72,
};

const CURSOR_THEMES = [
  { id: 'blue', accentColor: '#2f81f7', label: '守拙' },
  { id: 'orange', accentColor: '#d97757', label: '守拙' },
  { id: 'indigo', accentColor: '#7c63f5', label: '守拙' },
];

const ARROW_NATURAL_TIP_DEG = 122;

export const DEFAULT_PARAMS = {
  textOffsetX: -0.57,
  textOffsetY: 0.08,
  macroCamZ: 2.4,
  line1Speed: 0.95,
  line1Pause: 0.35,
  line2Speed: 0.85,
  line2Pause: 1.05,
  line3Speed: 0.9,
  line3Pause: 0.3,
  line4Speed: 1.5,
  line4Pause: 0.18,
  line5Speed: 1.35,
  line5Pause: 0.85,
  line6Speed: 0.45,
  line6Pause: 0.55,
  line7Speed: 0.6,
  line7Pause: 1.05,
  caretBlinkHz: 1.2,
  highlightDragDur: 0.4,
  spiralExitDur: 1.05,
  spiralTurns: 1.15,
  camFollowLead: 0.34,
};

const BASE_TIMELINE = {
  fps: 30,
  heroTimes: [0.08, 0.86, 1.48, 1.96, 2.30, 2.54],
  recenterSec: 2.34,
  fullHoldSec: 0.48,
  move1OffsetSec: 0.62,
  move1DurSec: 0.48,
  midPauseDurSec: 0.22,
  move2DurSec: 0.56,
  clickToTypeDelaySec: 0.14,
};

const CURSOR_STAGE1_CURVE = createCubicBezier(0.18, 0.88, 0.28, 1.0);
const CURSOR_STAGE2_CURVE = createCubicBezier(0.45, 0.0, 0.22, 1.0);
const LINE_SCROLL_CURVE = createCubicBezier(0.22, 1.0, 0.36, 1.0);
const HIGHLIGHT_DRAG_CURVE = createCubicBezier(0.32, 0.0, 0.22, 1.0);
const SPIRAL_SPIN_CURVE = createCubicBezier(0.36, 0.0, 0.72, 1.0);
const SPIRAL_RADIUS_CURVE = createCubicBezier(0.42, 0.0, 0.22, 1.0);
const SPIRAL_DIVE_CURVE = createCubicBezier(0.55, 0.0, 0.90, 0.18);
const OUTRO_CAM_WHIP_CURVE = createCubicBezier(0.68, 0.0, 0.94, 0.14);

function analyzeCurvePeak(curve) {
  const N = 240;
  let maxDeriv = 0;
  let peakU = 0.34;
  for (let i = 1; i < N; i += 1) {
    const u0 = (i - 1) / N;
    const u1 = (i + 1) / N;
    const d = (curve.progress(u1) - curve.progress(u0)) / (u1 - u0);
    if (d > maxDeriv) {
      maxDeriv = d;
      peakU = i / N;
    }
  }
  return { peakU, maxDeriv: Math.max(0.001, maxDeriv) };
}

const STAGE2_PROFILE = analyzeCurvePeak(CURSOR_STAGE2_CURVE);

function stage2SpeedNorm(rawU) {
  const eps = 0.004;
  const u0 = clamp(rawU - eps, 0, 1);
  const u1 = clamp(rawU + eps, 0, 1);
  if (u1 <= u0) return 0;
  const d = (CURSOR_STAGE2_CURVE.progress(u1) - CURSOR_STAGE2_CURVE.progress(u0)) / (u1 - u0);
  return clamp(d / STAGE2_PROFILE.maxDeriv, 0, 1);
}

const PHYS_SCALE = 100;
const FOV_DEG = 40;
const TAN_HALF_FOV = Math.tan(((FOV_DEG * 0.5) * Math.PI) / 180);

function getPanoramaHalfBounds(fullZ, aspect = 4 / 3) {
  const halfH = fullZ * TAN_HALF_FOV * 1.04;
  const halfW = halfH * aspect;
  return { halfW, halfH };
}

async function loadSavedParams() {
  try {
    const resp = await fetch(`/video/segments/seg01/params.json?v=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return { ...DEFAULT_PARAMS };
    const saved = await resp.json();
    return { ...DEFAULT_PARAMS, ...saved };
  } catch (_) {
    return { ...DEFAULT_PARAMS };
  }
}

function buildIntroSpecs(cardMetas, count, aspect = 4 / 3) {
  const rand = seededRandom(20261203);
  const fullZ = LOCKED_INTRO_VISUAL.fullZ;
  const { halfW, halfH } = getPanoramaHalfBounds(fullZ, aspect);
  const maxTiltRad = (LOCKED_INTRO_VISUAL.cardTiltDeg * Math.PI) / 180;
  const maxFallSpinRad = (LOCKED_INTRO_VISUAL.fallSpinDeg * Math.PI) / 180;

  const heroSlots = [
    { nx: -0.44, ny: -0.42, rot: -0.018 },
    { nx: 0.44, ny: 0.12, rot: 0.020 },
    { nx: -0.42, ny: 0.46, rot: -0.022 },
    { nx: 0.38, ny: -0.30, rot: 0.016 },
    { nx: 0.24, ny: -0.14, rot: -0.14 },
    { nx: 0.44, ny: -0.42, rot: 0.16 },
  ];

  const dynamicPoints = [
    { nx: 0.0, ny: 0.04 }, { nx: -0.74, ny: 0.08 }, { nx: 0.72, ny: 0.56 }, { nx: 0.02, ny: -0.72 },
    { nx: -0.04, ny: 0.74 }, { nx: 0.76, ny: -0.70 }, { nx: -0.76, ny: -0.72 }, { nx: 0.74, ny: 0.18 },
    { nx: -0.74, ny: 0.62 }, { nx: -0.24, ny: -0.24 }, { nx: 0.26, ny: 0.30 }, { nx: -0.68, ny: -0.30 },
    { nx: 0.68, ny: -0.26 }, { nx: -0.34, ny: 0.66 }, { nx: 0.36, ny: -0.64 }, { nx: -0.78, ny: 0.76 },
    { nx: 0.78, ny: 0.76 }, { nx: 0.0, ny: -0.08 }, { nx: -0.42, ny: -0.64 }, { nx: 0.42, ny: 0.52 },
  ];

  const remainCount = Math.max(0, count - heroSlots.length);
  const packTimes = [];
  if (remainCount > 0) {
    let cursor = BASE_TIMELINE.heroTimes[5];
    const startGap = 0.19;
    const minGap = 0.062;
    const decay = remainCount <= 1 ? 1 : Math.pow(minGap / startGap, 1 / Math.max(1, remainCount - 1));
    let gap = startGap;
    for (let k = 0; k < remainCount; k += 1) {
      cursor += gap;
      packTimes.push(cursor);
      gap = Math.max(minGap, gap * Math.max(0.84, decay));
    }
  }

  const specs = [];
  for (let i = 0; i < count; i += 1) {
    let x;
    let y;
    let rot;
    let appearSec;
    if (i < heroSlots.length) {
      x = heroSlots[i].nx * halfW;
      y = heroSlots[i].ny * halfH;
      rot = heroSlots[i].rot;
      appearSec = BASE_TIMELINE.heroTimes[i];
    } else {
      const k = i - heroSlots.length;
      appearSec = packTimes[k];
      const pt = dynamicPoints[k % dynamicPoints.length];
      x = (pt.nx + (rand() - 0.5) * 0.12) * halfW;
      y = (pt.ny + (rand() - 0.5) * 0.08) * halfH;
      const sign = rand() > 0.5 ? 1 : -1;
      const mag = lerp(0.28, 1.0, rand()) * maxTiltRad;
      rot = sign * mag;
    }

    const releaseDelay = rand() * 0.12;
    const fallGravity = halfH * (2.15 + rand() * 0.55);
    const spinSign = rand() > 0.5 ? 1 : -1;
    const fallSpinAccel = spinSign * lerp(0.42, 1.0, rand()) * maxFallSpinRad * 1.15;
    const fallDriftX = (rand() - 0.5) * halfW * 0.14;

    specs.push({
      index: i,
      x,
      y,
      rot,
      appearSec,
      popDur: i < 4 ? 0.16 : 0.11,
      cardWorldW: cardMetas[i].cardWorldW,
      cardWorldH: cardMetas[i].cardWorldH,
      releaseDelay,
      fallGravity,
      fallSpinAccel,
      fallDriftX,
    });
  }

  const packEndSec = specs[specs.length - 1].appearSec;
  const moveScale = LOCKED_INTRO_VISUAL.cursorMoveScale;
  const move1DurSec = BASE_TIMELINE.move1DurSec * moveScale;
  const midPauseDurSec = BASE_TIMELINE.midPauseDurSec * lerp(1.0, moveScale, 0.35);
  const move2DurSec = BASE_TIMELINE.move2DurSec * moveScale;

  const releaseSec = snapToFps(packEndSec + BASE_TIMELINE.fullHoldSec);
  const move1StartSec = snapToFps(releaseSec + BASE_TIMELINE.move1OffsetSec);
  const move1EndSec = snapToFps(move1StartSec + move1DurSec);
  const move2StartSec = snapToFps(move1EndSec + midPauseDurSec);
  const clickSec = snapToFps(move2StartSec + move2DurSec);
  const cutSec = snapToFps(move2StartSec + STAGE2_PROFILE.peakU * (clickSec - move2StartSec));
  const typeStartSec = snapToFps(clickSec + BASE_TIMELINE.clickToTypeDelaySec);

  return {
    specs,
    halfW,
    halfH,
    introTimeline: {
      ...BASE_TIMELINE,
      packEndSec,
      releaseSec,
      move1StartSec,
      move1EndSec,
      move2StartSec,
      cutSec,
      clickSec,
      typeStartSec,
    },
  };
}

function simulateRigidBodyTimeline(specs, halfW, halfH, introTimeline) {
  const Matter = window.Matter;
  if (!Matter) throw new Error('Matter.js not loaded on window.Matter');

  const { Engine, Bodies, Body, Composite } = Matter;
  const simHz = 120;
  const dtMs = 1000 / simHz;
  const releaseStep = Math.round(introTimeline.releaseSec * simHz);
  const simEndSec = introTimeline.cutSec + 0.5;
  const totalSteps = Math.ceil(simEndSec * simHz) + 4;
  const count = specs.length;

  const engine = Engine.create({
    gravity: { x: 0, y: 0, scale: 0.001 },
    positionIterations: 12,
    velocityIterations: 8,
  });

  const wallT = 160;
  const bw = halfW * PHYS_SCALE;
  const bh = halfH * PHYS_SCALE;
  const wallOpts = { isStatic: true, restitution: 0.42, friction: 0.15 };
  Composite.add(engine.world, [
    Bodies.rectangle(0, -bh - wallT * 0.5, bw * 2 + wallT * 2, wallT, wallOpts),
    Bodies.rectangle(0, bh + wallT * 0.5, bw * 2 + wallT * 2, wallT, wallOpts),
    Bodies.rectangle(-bw - wallT * 0.5, 0, wallT, bh * 2 + wallT * 2, wallOpts),
    Bodies.rectangle(bw + wallT * 0.5, 0, wallT, bh * 2 + wallT * 2, wallOpts),
  ]);

  const bodies = new Array(count).fill(null);
  const posX = new Float32Array(totalSteps * count);
  const posY = new Float32Array(totalSteps * count);
  const angZ = new Float32Array(totalSteps * count);
  const activeMask = new Uint8Array(totalSteps * count);

  for (let step = 0; step <= releaseStep; step += 1) {
    const t = step / simHz;
    for (let i = 0; i < count; i += 1) {
      if (bodies[i] || t < specs[i].appearSec) continue;
      const s = specs[i];
      const px = s.x * PHYS_SCALE;
      const py = -s.y * PHYS_SCALE;
      const pw = s.cardWorldW * PHYS_SCALE * 0.94;
      const ph = s.cardWorldH * PHYS_SCALE * 0.94;

      const body = Bodies.rectangle(px, py, pw, ph, {
        angle: -s.rot,
        chamfer: { radius: 6 },
        friction: 0.18,
        frictionAir: 0.095,
        restitution: 0.48,
        density: 0.0022,
      });

      const reachX = pw * 0.85;
      const reachY = ph * 1.15;
      for (let j = 0; j < count; j += 1) {
        const other = bodies[j];
        if (!other) continue;
        const dx = other.position.x - px;
        const dy = other.position.y - py;
        const ellipDist = Math.hypot(dx / Math.max(1, reachX), dy / Math.max(1, reachY));
        if (ellipDist < 1.32) {
          const proximity = 1 - ellipDist / 1.32;
          const dist = Math.hypot(dx, dy);
          const dirX = dist > 1 ? dx / dist : (i % 2 === 0 ? 0.35 : -0.35);
          const dirY = dist > 1 ? dy / dist : (j % 2 === 0 ? -0.92 : 0.92);
          const mag = (3.0 + proximity * 4.8) * (i < 6 ? 0.7 : 1.0);
          Body.setVelocity(other, {
            x: other.velocity.x + dirX * mag * 0.72,
            y: other.velocity.y + dirY * mag * 1.0,
          });
          const lever = clamp((dx * dirY - dy * dirX) / 220, -1, 1);
          Body.setAngularVelocity(other, other.angularVelocity + lever * 0.06 * proximity);
        }
      }
      Composite.add(engine.world, body);
      bodies[i] = body;
    }

    if (t > introTimeline.packEndSec + 0.06) {
      for (let i = 0; i < count; i += 1) {
        if (bodies[i]) bodies[i].frictionAir = 0.16;
      }
    }

    Engine.update(engine, dtMs);

    const base = step * count;
    for (let i = 0; i < count; i += 1) {
      const b = bodies[i];
      if (!b) continue;
      activeMask[base + i] = 1;
      posX[base + i] = b.position.x / PHYS_SCALE;
      posY[base + i] = -b.position.y / PHYS_SCALE;
      angZ[base + i] = -b.angle;
    }
  }

  const snapX = new Float32Array(count);
  const snapY = new Float32Array(count);
  const snapRot = new Float32Array(count);
  const snapBase = releaseStep * count;
  for (let i = 0; i < count; i += 1) {
    snapX[i] = posX[snapBase + i];
    snapY[i] = posY[snapBase + i];
    snapRot[i] = angZ[snapBase + i];
  }

  for (let step = releaseStep + 1; step < totalSteps; step += 1) {
    const t = step / simHz;
    const base = step * count;
    for (let i = 0; i < count; i += 1) {
      const s = specs[i];
      activeMask[base + i] = 1;
      const tau = Math.max(0, t - (introTimeline.releaseSec + s.releaseDelay));
      if (tau <= 0) {
        posX[base + i] = snapX[i];
        posY[base + i] = snapY[i];
        angZ[base + i] = snapRot[i];
      } else {
        const driftEase = smoothstep(0, 0.45, tau);
        posX[base + i] = snapX[i] + s.fallDriftX * tau * driftEase;
        posY[base + i] = snapY[i] - 0.5 * s.fallGravity * tau * tau;
        angZ[base + i] = snapRot[i] + 0.5 * s.fallSpinAccel * tau * tau;
      }
    }
  }

  function sampleCard(i, tSec) {
    const f = clamp(tSec * simHz, 0, totalSteps - 1.0001);
    const s0 = Math.floor(f);
    const s1 = s0 + 1;
    const a = f - s0;
    const idx0 = s0 * count + i;
    const idx1 = s1 * count + i;
    if (!activeMask[idx0]) return null;
    if (!activeMask[idx1]) return { x: posX[idx0], y: posY[idx0], rot: angZ[idx0] };
    return {
      x: lerp(posX[idx0], posX[idx1], a),
      y: lerp(posY[idx0], posY[idx1], a),
      rot: lerp(angZ[idx0], angZ[idx1], a),
    };
  }

  return { sampleCard };
}

function buildMultiLineSchedule(lines, firstTypeStartSec, params) {
  const dragDur = clamp(Number(params.highlightDragDur ?? 0.40), 0.15, 0.85);
  const linePlans = [];
  const highlightMissions = [];
  let cursor = firstTypeStartSec;
  let missionOrdinal = 0;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const ln = lines[idx];
    const speedKey = `line${idx + 1}Speed`;
    const pauseKey = `line${idx + 1}Pause`;
    const speed = clamp(Number(params[speedKey] ?? 1.0), 0.15, 2.5);
    const pauseSec = clamp(Number(params[pauseKey] ?? 0.45), 0.0, 3.5);

    const scrollDurSec = idx === 0 ? 0 : 0.30;
    const scrollStartSec = idx === 0 ? firstTypeStartSec : snapToFps(cursor);
    const typeStartSec = idx === 0 ? firstTypeStartSec : snapToFps(scrollStartSec + 0.11);

    const rand = seededRandom(20261205 + idx * 97);
    const charTimes = [];
    let t = typeStartSec;

    for (let i = 0; i < ln.chars.length; i += 1) {
      const ch = ln.chars[i];
      if (i === 0) {
        t += 0.045 / speed;
      } else {
        const isAscii = /^[\x00-\x7F]$/.test(ch);
        const isPunct = /[。！？，,.!?]/.test(ch);
        let baseStep = isAscii ? 0.072 : 0.125;
        if (isPunct) baseStep = 0.145;
        const jitter = (rand() - 0.5) * 0.022;
        t += (baseStep + jitter) / speed;
      }
      charTimes.push(t);
    }

    const typeEndSec = charTimes.length ? charTimes[charTimes.length - 1] : typeStartSec;
    const typeDurSec = Math.max(0.05, typeEndSec - typeStartSec);

    let highlight = null;
    if (ln.highlight) {
      const kwEndCharIdx = Math.min(charTimes.length - 1, Math.max(0, ln.highlight.endChar - 1));
      const kwReadySec = charTimes[kwEndCharIdx] ?? typeEndSec;
      const approachDur = 0.28;
      const pressDur = 0.07;
      const releaseDur = 0.06;

      const pressStartSec = snapToFps(kwReadySec + 0.05);
      const approachStartSec = snapToFps(pressStartSec - approachDur);
      const dragStartSec = snapToFps(pressStartSec + pressDur);
      const dragEndSec = snapToFps(dragStartSec + dragDur);
      const releaseEndSec = snapToFps(dragEndSec + releaseDur);

      const cursorIndex = missionOrdinal % 3;
      missionOrdinal += 1;

      highlight = {
        lineIndex: idx,
        cursorIndex,
        approachStartSec,
        pressStartSec,
        dragStartSec,
        dragEndSec,
        releaseEndSec,
      };
      highlightMissions.push(highlight);
    }

    linePlans.push({
      index: idx,
      line: ln,
      speed,
      pauseSec,
      scrollStartSec,
      scrollDurSec,
      typeStartSec,
      typeEndSec,
      typeDurSec,
      charTimes,
      highlight,
    });

    cursor = typeEndSec + pauseSec;
  }

  const lastLine = linePlans[linePlans.length - 1];
  const lastMissionEnd = highlightMissions.length
    ? highlightMissions[highlightMissions.length - 1].releaseEndSec
    : 0;
  const outroSpiralStartSec = snapToFps(Math.max(lastLine.typeEndSec + lastLine.pauseSec, lastMissionEnd + 0.28));
  const spiralExitDur = clamp(Number(params.spiralExitDur ?? 1.05), 0.55, 2.0);
  const camFollowLead = clamp(Number(params.camFollowLead ?? 0.34), 0.10, 0.65);
  const camFollowStartSec = snapToFps(outroSpiralStartSec + spiralExitDur * camFollowLead);
  const durationSec = snapToFps(outroSpiralStartSec + spiralExitDur);

  return {
    linePlans,
    highlightMissions,
    outroSpiralStartSec,
    spiralExitDur,
    camFollowStartSec,
    durationSec,
  };
}

function buildBadgeTimeline(clickSec, schedule) {
  const events = [{ at: clickSec, label: '准备中' }];

  for (const plan of schedule.linePlans) {
    events.push({ at: plan.typeStartSec, label: plan.line.typingLabel });
    if (plan.highlight) {
      events.push({ at: plan.highlight.pressStartSec - 0.05, label: plan.line.highlightLabel });
      events.push({ at: plan.highlight.releaseEndSec + 0.06, label: plan.line.pauseLabel });
    } else if (plan.pauseSec >= 0.20) {
      events.push({ at: plan.typeEndSec + 0.06, label: plan.line.pauseLabel });
    }
  }

  events.sort((a, b) => a.at - b.at);
  const clean = [];
  for (const ev of events) {
    if (!clean.length || clean[clean.length - 1].label !== ev.label) {
      clean.push(ev);
    }
  }
  return clean;
}

function sampleBadgeState(badgeEvents, tSec) {
  if (!badgeEvents.length) return { label: '打字中', prevLabel: null, blend: 1 };
  let idx = 0;
  for (let i = 0; i < badgeEvents.length; i += 1) {
    if (tSec >= badgeEvents[i].at) idx = i;
    else break;
  }
  const cur = badgeEvents[idx];
  const prev = idx > 0 ? badgeEvents[idx - 1] : null;
  const blend = prev ? smoothstep(0, 0.14, tSec - cur.at) : 1;
  return {
    label: cur.label,
    prevLabel: prev ? prev.label : null,
    blend,
  };
}

export async function createSegment({ canvas, width, height, fps = 30, quality = 'preview', params: initOverrides = null }) {
  const [saved, avatarMap] = await Promise.all([
    loadSavedParams(),
    preloadAvatarImages(COMMENTS),
  ]);
  let params = { ...saved, ...(initOverrides || {}) };

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LOCKED_INTRO_VISUAL.bgColor);

  const aspect = width / height;
  const camera = new THREE.PerspectiveCamera(FOV_DEG, aspect, 0.1, 100);
  const post = createOpticalPostPipeline(renderer, width, height);

  const INPUT_PLANE_Z = -0.45;
  const CURSOR_PLANE_Z = 0.28;
  const MACRO_CENTER_Y = LOCKED_INTRO_VISUAL.macroCenterY;

  const typingStage = createMacroTypingStage({
    quality,
    maxAnisotropy,
    accentBlue: LOCKED_INTRO_VISUAL.accentBlue,
    textColor: LOCKED_INTRO_VISUAL.inputTextColor,
    macroCenterY: MACRO_CENTER_Y,
  });
  const typingMat = new THREE.MeshBasicMaterial({
    map: typingStage.texture,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const typingMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(typingStage.worldW, typingStage.worldH),
    typingMat,
  );
  typingMesh.position.set(0, MACRO_CENTER_Y, INPUT_PLANE_Z);
  typingMesh.renderOrder = 2;
  scene.add(typingMesh);

  const cursorRigs = CURSOR_THEMES.map((theme, idx) => {
    const texInfo = createCursorTexture({
      quality,
      maxAnisotropy,
      params: { accentBlue: theme.accentColor },
    });
    const tagInfo = createCursorTagTexture({
      quality,
      maxAnisotropy,
      params: {
        accentBlue: theme.accentColor,
        cursorTagText: theme.label,
      },
    });

    const arrowMat = new THREE.MeshBasicMaterial({
      map: texInfo.texture,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const arrowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), arrowMat);
    arrowMesh.renderOrder = 210 + idx * 4;
    arrowMesh.visible = false;
    scene.add(arrowMesh);

    const tagMat = new THREE.MeshBasicMaterial({
      map: tagInfo.texture,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const tagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tagMat);
    tagMesh.renderOrder = 209 + idx * 4;
    tagMesh.visible = false;
    scene.add(tagMesh);

    return { idx, theme, texInfo, tagInfo, arrowMesh, arrowMat, tagMesh, tagMat };
  });

  const activeComments = COMMENTS.slice(0, LOCKED_INTRO_VISUAL.cardCount);
  const cardMetas = activeComments.map((comment) =>
    createCommentCardTexture(comment, {
      quality,
      maxAnisotropy,
      params: LOCKED_INTRO_VISUAL,
      avatarImage: avatarMap.get(comment.avatar) || null,
    }),
  );
  const introBuilt = buildIntroSpecs(cardMetas, activeComments.length, aspect);
  const specs = introBuilt.specs;
  const introTimeline = introBuilt.introTimeline;
  const currentHalfW = introBuilt.halfW;
  const currentHalfH = introBuilt.halfH;
  const physics = simulateRigidBodyTimeline(specs, currentHalfW, currentHalfH, introTimeline);

  const cards = specs.map((spec, idx) => {
    const texInfo = cardMetas[idx];
    const geo = new THREE.PlaneGeometry(texInfo.worldW, texInfo.worldH);
    const mat = new THREE.MeshBasicMaterial({
      map: texInfo.texture,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 10 + idx;
    mesh.visible = false;
    scene.add(mesh);
    return { spec, mesh, mat };
  });

  const springTrack = simulateSpringTrack({
    durationSec: introTimeline.cutSec + 0.5,
    stepHz: 240,
    stiffness: 140,
    damping: 16.0,
    initial: { x: specs[0].x, y: specs[0].y, z: LOCKED_INTRO_VISUAL.macroZ },
    targetAt(t) {
      const mZ = LOCKED_INTRO_VISUAL.macroZ;
      if (t < introTimeline.heroTimes[1]) return { x: specs[0].x, y: specs[0].y, z: mZ, stiffness: 135, damping: 16.0 };
      if (t < introTimeline.heroTimes[2]) return { x: specs[1].x, y: specs[1].y, z: mZ, stiffness: 145, damping: 16.2 };
      if (t < introTimeline.heroTimes[3]) return { x: specs[2].x, y: specs[2].y, z: mZ, stiffness: 160, damping: 16.8 };
      if (t < introTimeline.recenterSec) return { x: specs[3].x, y: specs[3].y, z: mZ, stiffness: 175, damping: 17.5 };
      return { x: 0, y: 0, z: LOCKED_INTRO_VISUAL.fullZ, stiffness: 88, damping: 16.8 };
    },
  });

  let schedule = buildMultiLineSchedule(typingStage.lines, introTimeline.typeStartSec, params);
  let badgeEvents = buildBadgeTimeline(introTimeline.clickSec, schedule);

  const LEAD_ROAM_START = snapToFps(introTimeline.clickSec + 0.14);
  const TEAMMATE_ENTRY_SEC = [
    introTimeline.clickSec,
    snapToFps(introTimeline.clickSec + 0.22),
    snapToFps(introTimeline.clickSec + 0.42),
  ];

  function getMacroMetrics() {
    const macroCamZ = clamp(Number(params.macroCamZ ?? 2.4), 1.8, 8.5);
    const camRatio = (macroCamZ - INPUT_PLANE_Z) / (LOCKED_INTRO_VISUAL.endMacroZ - INPUT_PLANE_Z);
    const textOffsetX = Number(params.textOffsetX ?? -0.57);
    const textOffsetY = Number(params.textOffsetY ?? 0.08);
    const visHalfW = 1.68 * camRatio;
    const visHalfH = 1.155 * camRatio;
    return {
      macroCamZ,
      camRatio,
      visHalfW,
      visHalfH,
      textOffsetX,
      textOffsetY,
      roamWorldH: 0.285 * camRatio,
      clickMacroWorldH: LOCKED_INTRO_VISUAL.cursorSize * 0.68 * camRatio,
    };
  }

  function sampleScrollUnits(tSec) {
    let scroll = 0;
    for (let idx = 1; idx < schedule.linePlans.length; idx += 1) {
      const p = schedule.linePlans[idx];
      if (tSec <= p.scrollStartSec) break;
      const u = clamp((tSec - p.scrollStartSec) / Math.max(0.01, p.scrollDurSec), 0, 1);
      scroll += LINE_SCROLL_CURVE.progress(u);
    }
    return scroll;
  }

  let cursorPlans = [[], [], []];

  function buildCursorRoamPlans() {
    const mm = getMacroMetrics();
    const clickWorld = typingStage.getClickWorld(mm.textOffsetX, mm.textOffsetY);
    const { visHalfW, visHalfH } = mm;

    const QUADRANT_POOLS = [
      [
        { nx: 0.46, ny: -0.44 },
        { nx: 0.50, ny: 0.38 },
        { nx: 0.42, ny: -0.50 },
        { nx: 0.54, ny: 0.24 },
        { nx: 0.34, ny: -0.52 },
        { nx: 0.52, ny: 0.42 },
      ],
      [
        { nx: 0.50, ny: 0.42 },
        { nx: 0.52, ny: -0.36 },
        { nx: -0.48, ny: -0.48 },
        { nx: 0.44, ny: 0.48 },
        { nx: 0.48, ny: -0.48 },
        { nx: 0.14, ny: -0.54 },
      ],
      [
        { nx: -0.50, ny: -0.46 },
        { nx: -0.52, ny: 0.40 },
        { nx: -0.44, ny: -0.50 },
        { nx: -0.50, ny: 0.34 },
        { nx: -0.46, ny: -0.48 },
        { nx: -0.52, ny: 0.44 },
      ],
    ];

    const toWorldPt = (npt, jitterX = 0, jitterY = 0) => ({
      x: clamp(npt.nx + jitterX, -0.58, 0.58) * visHalfW,
      y: MACRO_CENTER_Y + clamp(npt.ny + jitterY, -0.56, 0.54) * visHalfH,
    });

    const approxPlanPosAt = (segsRef, tQuery) => {
      if (!segsRef || !segsRef.length) return null;
      let s = segsRef[segsRef.length - 1];
      for (let i = 0; i < segsRef.length; i += 1) {
        if (tQuery <= segsRef[i].t1) {
          s = segsRef[i];
          break;
        }
      }
      if (s.type === 'pause') return s.pt;
      if (s.type === 'move') {
        const u = clamp((tQuery - s.t0) / Math.max(0.01, s.t1 - s.t0), 0, 1);
        return { x: lerp(s.from.x, s.to.x, u), y: lerp(s.from.y, s.to.y, u) };
      }
      return s.from;
    };

    const plans = [[], [], []];

    for (let cIdx = 0; cIdx < 3; cIdx += 1) {
      const rand = seededRandom(202612059 + cIdx * 1337);
      const segs = [];
      const mission = schedule.highlightMissions.find((m) => m.cursorIndex === cIdx) || null;
      const pool = QUADRANT_POOLS[cIdx];
      let poolCursor = 0;

      const pickNextWaypoint = (curPt, arrivalSec) => {
        let bestCand = toWorldPt(pool[poolCursor % pool.length]);
        let bestScore = -1e9;
        for (let tries = 0; tries < pool.length; tries += 1) {
          const base = pool[(poolCursor + tries) % pool.length];
          const cand = toWorldPt(base, (rand() - 0.5) * 0.10, (rand() - 0.5) * 0.08);
          const selfDist = Math.hypot(cand.x - curPt.x, cand.y - curPt.y);
          let minOtherDist = 99;
          for (let prevIdx = 0; prevIdx < cIdx; prevIdx += 1) {
            const op = approxPlanPosAt(plans[prevIdx], arrivalSec);
            if (op) minOtherDist = Math.min(minOtherDist, Math.hypot(cand.x - op.x, cand.y - op.y));
          }
          const score = Math.min(minOtherDist, 1.2 * mm.camRatio) * 2.0 + Math.min(selfDist, 0.9 * mm.camRatio);
          if (selfDist > 0.28 * mm.camRatio && minOtherDist > 0.68 * mm.camRatio) {
            poolCursor += tries + 1;
            return cand;
          }
          if (score > bestScore) {
            bestScore = score;
            bestCand = cand;
          }
        }
        poolCursor += 1;
        return bestCand;
      };

      const appendRoamUntil = (startT, startPt, endT, finalTargetPt = null, initialScaleFrom = null) => {
        let t = startT;
        let pt = { ...startPt };
        let isFirst = true;

        while (t < endT - 0.04) {
          const remain = endT - t;

          if (finalTargetPt && remain <= 1.05) {
            const pauseAfter = remain > 0.72 ? 0.14 : 0.0;
            const moveDur = Math.max(0.24, remain - pauseAfter);
            segs.push({
              type: 'move',
              t0: t,
              t1: t + moveDur,
              from: pt,
              to: finalTargetPt,
              arcBias: (rand() > 0.5 ? 1 : -1) * lerp(0.13, 0.20, rand()),
              curveKey: 'approach',
              tier: 'approach',
              scaleFrom: isFirst ? initialScaleFrom : null,
            });
            t += moveDur;
            pt = { ...finalTargetPt };
            isFirst = false;
            if (pauseAfter > 0.02 && t < endT) {
              segs.push({ type: 'pause', t0: t, t1: endT, pt, driftPhase: rand() * 6.28 });
              t = endT;
            }
            break;
          }

          const moveDur = Math.min(remain, lerp(0.56, 0.86, rand()));
          const nextPt = pickNextWaypoint(pt, t + moveDur);
          const useStrike = !isFirst && rand() > 0.55;
          segs.push({
            type: 'move',
            t0: t,
            t1: t + moveDur,
            from: pt,
            to: nextPt,
            arcBias: (rand() > 0.5 ? 1 : -1) * lerp(0.13, 0.20, rand()),
            curveKey: useStrike ? 'strike' : 'approach',
            tier: useStrike ? 'strike' : 'approach',
            scaleFrom: isFirst ? initialScaleFrom : null,
          });
          t += moveDur;
          pt = nextPt;
          isFirst = false;

          const leftAfterMove = endT - t;
          if (leftAfterMove > 0.18) {
            const maxPause = finalTargetPt ? Math.max(0.12, leftAfterMove - 0.55) : leftAfterMove;
            const pauseDur = Math.min(maxPause, lerp(0.16, 0.34, rand()));
            if (pauseDur > 0.06) {
              segs.push({ type: 'pause', t0: t, t1: t + pauseDur, pt, driftPhase: rand() * 6.28 });
              t += pauseDur;
            }
          }
        }

        return { endPt: pt, endT: t };
      };

      let curT;
      let curPt;
      let firstScaleFrom = null;

      if (cIdx === 0) {
        curT = LEAD_ROAM_START;
        curPt = { ...clickWorld };
        firstScaleFrom = mm.clickMacroWorldH;
      } else if (cIdx === 1) {
        curT = TEAMMATE_ENTRY_SEC[1];
        curPt = { x: visHalfW * 1.32, y: MACRO_CENTER_Y + visHalfH * 0.92 };
      } else {
        curT = TEAMMATE_ENTRY_SEC[2];
        curPt = { x: -visHalfW * 1.32, y: MACRO_CENTER_Y - visHalfH * 0.98 };
      }

      if (mission) {
        const scrollAtPress = sampleScrollUnits(mission.pressStartSec);
        const kw = typingStage.getKeywordWorldBounds(mission.lineIndex, scrollAtPress, mm.textOffsetX, mm.textOffsetY);
        const nearOffsets = [
          { dx: 0.22, dy: -0.34 },   
          { dx: 0.30, dy: 0.30 },    
          { dx: -0.26, dy: -0.34 },  
        ];
        const noff = nearOffsets[cIdx];
        const stagingPt = kw
          ? {
              x: clamp(kw.startX + noff.dx * mm.camRatio, -0.66 * visHalfW, 0.66 * visHalfW),
              y: clamp(kw.midY + noff.dy * mm.camRatio, MACRO_CENTER_Y - 0.62 * visHalfH, MACRO_CENTER_Y + 0.58 * visHalfH),
            }
          : toWorldPt(pool[0]);

        const beforeRes = appendRoamUntil(curT, curPt, mission.approachStartSec, stagingPt, firstScaleFrom);

        segs.push({
          type: 'mission',
          t0: mission.approachStartSec,
          t1: mission.releaseEndSec,
          from: beforeRes.endPt,
          mission,
        });

        const scrollAtEnd = sampleScrollUnits(mission.releaseEndSec);
        const kwEnd = typingStage.getKeywordWorldBounds(mission.lineIndex, scrollAtEnd, mm.textOffsetX, mm.textOffsetY);
        const afterStartPt = kwEnd ? { x: kwEnd.endX, y: kwEnd.midY } : beforeRes.endPt;

        const spiralStageAngles = [0.22, 0.22 + (Math.PI * 2) / 3, 0.22 + (Math.PI * 4) / 3];
        const stageAng = spiralStageAngles[cIdx];
        const spiralStagePt = {
          x: Math.cos(stageAng) * visHalfW * 0.48,
          y: MACRO_CENTER_Y + Math.sin(stageAng) * visHalfH * 0.44,
        };
        const afterRes = appendRoamUntil(mission.releaseEndSec, afterStartPt, schedule.outroSpiralStartSec, spiralStagePt, null);
        segs.push({
          type: 'spiralExit',
          t0: schedule.outroSpiralStartSec,
          t1: schedule.durationSec + 0.2,
          from: afterRes.endPt,
          cIdx,
        });
      } else {
        const spiralStageAngles = [0.22, 0.22 + (Math.PI * 2) / 3, 0.22 + (Math.PI * 4) / 3];
        const stageAng = spiralStageAngles[cIdx];
        const spiralStagePt = {
          x: Math.cos(stageAng) * visHalfW * 0.48,
          y: MACRO_CENTER_Y + Math.sin(stageAng) * visHalfH * 0.44,
        };
        const afterRes = appendRoamUntil(curT, curPt, schedule.outroSpiralStartSec, spiralStagePt, firstScaleFrom);
        segs.push({
          type: 'spiralExit',
          t0: schedule.outroSpiralStartSec,
          t1: schedule.durationSec + 0.2,
          from: afterRes.endPt,
          cIdx,
        });
      }

      plans[cIdx] = segs;
    }

    cursorPlans = plans;
  }

  buildCursorRoamPlans();

  function sampleOutroCamera(tSec, mm) {
    if (tSec <= schedule.camFollowStartSec) {
      return { camFollowU: 0, camDropY: 0, swayWeight: 1, distortWeight: 1 };
    }
    const followDur = Math.max(0.05, schedule.durationSec - schedule.camFollowStartSec);
    const camFollowU = clamp((tSec - schedule.camFollowStartSec) / followDur, 0, 1);
    const camDropDist = mm.visHalfH * 3.85;
    const camDropY = camDropDist * OUTRO_CAM_WHIP_CURVE.progress(camFollowU);
    const swayWeight = 1 - smoothstep(0.0, 0.35, camFollowU);
    const distortWeight = 1 - smoothstep(0.12, 0.88, camFollowU);
    return { camFollowU, camDropY, swayWeight, distortWeight };
  }

  function sampleCursorState(cIdx, tSec) {
    const mm = getMacroMetrics();
    const clickWorld = typingStage.getClickWorld(mm.textOffsetX, mm.textOffsetY);
    const clickX = clickWorld.x;
    const clickY = clickWorld.y;
    const ROAM_H = mm.roamWorldH;
    const CLICK_H = mm.clickMacroWorldH;

    const computeCenterAimDeg = (x, y) => {
      const dx = 0 - x;
      const dy = MACRO_CENTER_Y - y;
      if (Math.hypot(dx, dy) < 1e-4) return 0;
      const targetTipDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      return wrapDeg(targetTipDeg - ARROW_NATURAL_TIP_DEG);
    };

    if (cIdx === 0) {
      const { move1StartSec, move1EndSec, move2StartSec, clickSec } = introTimeline;
      if (tSec < move1StartSec) {
        return { visible: false, x: 0, y: 0, rotDeg: 0, worldH: CLICK_H, useTagLag: false, highlightBlend: 1 };
      }

      const p0 = { x: currentHalfW * 1.28, y: -currentHalfH * 0.58 };
      const p1 = { x: 1.05, y: MACRO_CENTER_Y + 0.42 };
      const ctrl1 = { x: lerp(p0.x, p1.x, 0.48) + 0.35, y: lerp(p0.y, p1.y, 0.58) + 0.46 };
      const ctrl2 = { x: lerp(p1.x, clickX, 0.48), y: Math.min(p1.y, clickY) - 0.52 };

      if (tSec <= move1EndSec) {
        const rawU = clamp((tSec - move1StartSec) / Math.max(0.01, move1EndSec - move1StartSec), 0, 1);
        const pos = evalQuadBezier(p0, ctrl1, p1, CURSOR_STAGE1_CURVE.progress(rawU));
        return {
          visible: true,
          x: pos.x,
          y: pos.y,
          rotDeg: 28 * Math.pow(1 - rawU, 1.35),
          worldH: LOCKED_INTRO_VISUAL.cursorSize,
          useTagLag: false,
          highlightBlend: 1,
        };
      }
      if (tSec < move2StartSec) {
        return {
          visible: true,
          x: p1.x,
          y: p1.y,
          rotDeg: 0,
          worldH: LOCKED_INTRO_VISUAL.cursorSize,
          useTagLag: false,
          highlightBlend: 1,
        };
      }
      if (tSec <= clickSec) {
        const rawU = clamp((tSec - move2StartSec) / Math.max(0.01, clickSec - move2StartSec), 0, 1);
        const pos = evalQuadBezier(p1, ctrl2, { x: clickX, y: clickY }, CURSOR_STAGE2_CURVE.progress(rawU));
        const speedNorm = stage2SpeedNorm(rawU);
        const isCut = tSec >= introTimeline.cutSec;
        return {
          visible: true,
          x: pos.x,
          y: pos.y,
          rotDeg: 52 * Math.pow(speedNorm, 0.85),
          worldH: isCut ? CLICK_H : LOCKED_INTRO_VISUAL.cursorSize,
          useTagLag: false,
          highlightBlend: 1,
        };
      }
      if (tSec < LEAD_ROAM_START) {
        const clickScale = evalClickScale(tSec - clickSec, 4 / 30);
        return {
          visible: true,
          x: clickX,
          y: clickY,
          rotDeg: 0,
          worldH: CLICK_H * clickScale,
          useTagLag: true,
          highlightBlend: 1,
        };
      }
    } else if (tSec < TEAMMATE_ENTRY_SEC[cIdx]) {
      const seg0 = cursorPlans[cIdx][0];
      const fx = seg0?.from?.x ?? 0;
      const fy = seg0?.from?.y ?? MACRO_CENTER_Y;
      return { visible: false, x: fx, y: fy, rotDeg: 0, worldH: ROAM_H, useTagLag: true, highlightBlend: 0 };
    }

    const segs = cursorPlans[cIdx];
    if (!segs || !segs.length) {
      return { visible: false, x: 0, y: MACRO_CENTER_Y, rotDeg: 0, worldH: ROAM_H, useTagLag: true, highlightBlend: 0 };
    }

    let seg = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i += 1) {
      if (tSec <= segs[i].t1) {
        seg = segs[i];
        break;
      }
    }

    const missionSeg = segs.find((s) => s.type === 'mission');
    let postMissionBlend = 0;
    if (missionSeg && tSec > missionSeg.t1) {
      postMissionBlend = 1 - smoothstep(missionSeg.t1, missionSeg.t1 + 0.36, tSec);
    }
    const postClickBlend = cIdx === 0 ? 1 - smoothstep(LEAD_ROAM_START, LEAD_ROAM_START + 0.38, tSec) : 0;

    if (seg.type === 'move') {
      const dur = Math.max(0.04, seg.t1 - seg.t0);
      const rawU = clamp((tSec - seg.t0) / dur, 0, 1);
      const curve = CURSOR_CURVES[seg.curveKey] || CURSOR_CURVES.approach;
      const u = curve.progress(rawU);
      const ctrl = makeArcControlPoint(seg.from, seg.to, seg.arcBias);
      const ev = evalQuadBezier(seg.from, ctrl, seg.to, u);

      const eps = 0.004;
      const pA = evalQuadBezier(seg.from, ctrl, seg.to, curve.progress(clamp(rawU - eps, 0, 1)));
      const pB = evalQuadBezier(seg.from, ctrl, seg.to, curve.progress(clamp(rawU + eps, 0, 1)));
      const dt = 2 * eps * dur;
      const vx = (pB.x - pA.x) / dt;
      const vy = (pB.y - pA.y) / dt;

      const motionTilt = computeAdaptiveTiltDeg({
        vx,
        vy,
        refSpeed: 4.5 * mm.camRatio,
        tier: seg.tier === 'strike' ? 'approach' : 'subtle',
        maxTiltDeg: 24,
        coordSystem: 'threejs',
      });

      const centerDeg = computeCenterAimDeg(ev.x, ev.y);
      const uprightWeight = Math.max(postMissionBlend, postClickBlend);
      const baseDeg = lerpAngleDeg(centerDeg, 0, uprightWeight);
      const rotDeg = wrapDeg(baseDeg + motionTilt * 0.72);
      const worldH = seg.scaleFrom != null
        ? lerp(seg.scaleFrom, ROAM_H, smoothstep(0.0, 0.85, rawU))
        : ROAM_H;

      return {
        visible: true,
        x: ev.x,
        y: ev.y,
        rotDeg,
        worldH,
        useTagLag: true,
        highlightBlend: uprightWeight,
      };
    }

    if (seg.type === 'spiralExit') {
      const dur = Math.max(0.1, schedule.spiralExitDur);
      const u = clamp((tSec - seg.t0) / dur, 0, 1);
      const turns = clamp(Number(params.spiralTurns ?? 1.15), 0.4, 2.5);

      const sx = seg.from.x;
      const sy = seg.from.y;
      const r0 = Math.hypot(sx, sy - MACRO_CENTER_Y);
      const a0 = Math.atan2(sy - MACRO_CENTER_Y, sx);
      const baseRefAngle = 0.22;
      const targetPhase = baseRefAngle + cIdx * ((Math.PI * 2) / 3);
      let deltaA = ((targetPhase - a0 + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      if (deltaA <= -Math.PI) deltaA += Math.PI * 2;

      const evalSpiralScreenRel = (uSample) => {
        const uu = clamp(uSample, 0, 1);
        const phaseBlend = smoothstep(0.0, 0.42, uu);
        const angle = a0 + deltaA * phaseBlend - turns * Math.PI * 2 * SPIRAL_SPIN_CURVE.progress(uu);
        const rInU = clamp(uu / 0.72, 0, 1);
        const rMin = lerp(0.18, 0.11, smoothstep(0.45, 0.85, uu)) * mm.camRatio;
        const radius = lerp(r0, rMin, SPIRAL_RADIUS_CURVE.progress(rInU));

        const ellipseY = lerp(1.0, 0.28, smoothstep(0.0, 0.50, uu));
        const diveU = clamp((uu - 0.14) / 0.66, 0, 1);
        const relDropY = mm.visHalfH * 2.55 * SPIRAL_DIVE_CURVE.progress(diveU);

        const rx = radius * Math.cos(angle);
        const ry = radius * Math.sin(angle) * ellipseY - relDropY;
        return { rx, ry, angle };
      };

      const cur = evalSpiralScreenRel(u);
      const eps = 0.005;
      const pPrev = evalSpiralScreenRel(clamp(u - eps, 0, 1));
      const pNext = evalSpiralScreenRel(clamp(u + eps, 0, 1));
      const dt = Math.max(1e-4, (Math.min(1, u + eps) - Math.max(0, u - eps)) * dur);
      const vx = (pNext.rx - pPrev.rx) / dt;
      const vy = (pNext.ry - pPrev.ry) / dt;

      const velAngleDeg = (Math.atan2(vy, vx) * 180) / Math.PI;
      const tangentRotDeg = wrapDeg(velAngleDeg - ARROW_NATURAL_TIP_DEG);
      const startAimDeg = computeCenterAimDeg(sx, sy);
      const rotDeg = lerpAngleDeg(startAimDeg, tangentRotDeg, smoothstep(0.0, 0.16, u));

      const outroCam = sampleOutroCamera(tSec, mm);
      const worldX = cur.rx;
      const worldY = (MACRO_CENTER_Y - outroCam.camDropY) + cur.ry;

      const depthSin = Math.sin(cur.angle);
      const depthScale = lerp(1.0, 1.0 + 0.13 * depthSin, smoothstep(0.0, 0.28, u));
      const depthOrder = Math.round((depthSin + 1) * 5);

      return {
        visible: true,
        x: worldX,
        y: worldY,
        rotDeg,
        worldH: ROAM_H * depthScale,
        useTagLag: true,
        highlightBlend: 0,
        depthOrder,
      };
    }

    if (seg.type === 'pause') {
      const dur = Math.max(0.04, seg.t1 - seg.t0);
      const u = clamp((tSec - seg.t0) / dur, 0, 1);
      const env = Math.sin(Math.PI * u);
      const x = seg.pt.x + Math.sin(tSec * 2.1 + seg.driftPhase) * 0.016 * mm.camRatio * env;
      const y = seg.pt.y + Math.cos(tSec * 1.7 + seg.driftPhase) * 0.012 * mm.camRatio * env;
      const uprightWeight = Math.max(postMissionBlend, postClickBlend);
      const rotDeg = lerpAngleDeg(computeCenterAimDeg(x, y), 0, uprightWeight);
      return {
        visible: true,
        x,
        y,
        rotDeg,
        worldH: ROAM_H,
        useTagLag: true,
        highlightBlend: uprightWeight,
      };
    }

    const m = seg.mission;
    const scrollNow = sampleScrollUnits(tSec);
    const kw = typingStage.getKeywordWorldBounds(m.lineIndex, scrollNow, mm.textOffsetX, mm.textOffsetY);
    if (!kw) {
      return { visible: true, x: seg.from.x, y: seg.from.y, rotDeg: 0, worldH: ROAM_H, useTagLag: true, highlightBlend: 0 };
    }

    const startPt = { x: kw.startX, y: kw.midY };
    const endPt = { x: kw.endX, y: kw.midY };

    if (tSec < m.pressStartSec) {
      const dur = Math.max(0.04, m.pressStartSec - m.approachStartSec);
      const rawU = clamp((tSec - m.approachStartSec) / dur, 0, 1);
      const u = CURSOR_CURVES.strike.progress(rawU);
      const ctrl = makeArcControlPoint(seg.from, startPt, -0.16);
      const ev = evalQuadBezier(seg.from, ctrl, startPt, u);

      const eps = 0.004;
      const pA = evalQuadBezier(seg.from, ctrl, startPt, CURSOR_CURVES.strike.progress(clamp(rawU - eps, 0, 1)));
      const pB = evalQuadBezier(seg.from, ctrl, startPt, CURSOR_CURVES.strike.progress(clamp(rawU + eps, 0, 1)));
      const dt = 2 * eps * dur;
      const motionTilt = computeAdaptiveTiltDeg({
        vx: (pB.x - pA.x) / dt,
        vy: (pB.y - pA.y) / dt,
        refSpeed: 4.8 * mm.camRatio,
        tier: 'approach',
        coordSystem: 'threejs',
      });
      const hlBlend = smoothstep(0.0, 0.85, rawU);
      const baseDeg = lerpAngleDeg(computeCenterAimDeg(ev.x, ev.y), 0, hlBlend);
      return {
        visible: true,
        x: ev.x,
        y: ev.y,
        rotDeg: wrapDeg(baseDeg + motionTilt * 0.7),
        worldH: ROAM_H,
        useTagLag: true,
        highlightBlend: hlBlend,
      };
    }

    if (tSec < m.dragStartSec) {
      const dur = Math.max(0.02, m.dragStartSec - m.pressStartSec);
      const u = clamp((tSec - m.pressStartSec) / dur, 0, 1);
      const pressScale = lerp(1.0, 0.89, Math.sin(u * Math.PI * 0.5));
      return {
        visible: true,
        x: startPt.x,
        y: startPt.y,
        rotDeg: 0,
        worldH: ROAM_H * pressScale,
        useTagLag: true,
        highlightBlend: 1,
      };
    }

    if (tSec <= m.dragEndSec) {
      const dur = Math.max(0.04, m.dragEndSec - m.dragStartSec);
      const rawU = clamp((tSec - m.dragStartSec) / dur, 0, 1);
      const u = HIGHLIGHT_DRAG_CURVE.progress(rawU);
      const x = lerp(startPt.x, endPt.x, u);
      const y = kw.midY;

      const eps = 0.004;
      const u0 = HIGHLIGHT_DRAG_CURVE.progress(clamp(rawU - eps, 0, 1));
      const u1 = HIGHLIGHT_DRAG_CURVE.progress(clamp(rawU + eps, 0, 1));
      const vx = ((endPt.x - startPt.x) * (u1 - u0)) / (2 * eps * dur);
      const tiltDeg = computeAdaptiveTiltDeg({
        vx,
        vy: 0,
        refSpeed: 3.4 * mm.camRatio,
        tier: 'subtle',
        maxTiltDeg: 18,
        coordSystem: 'threejs',
      });
      return {
        visible: true,
        x,
        y,
        rotDeg: tiltDeg,
        worldH: ROAM_H * 0.90,
        useTagLag: true,
        highlightBlend: 1,
      };
    }

    const dur = Math.max(0.02, m.releaseEndSec - m.dragEndSec);
    const u = clamp((tSec - m.dragEndSec) / dur, 0, 1);
    const relScale = lerp(0.90, 1.0, smoothstep(0, 1, u));
    return {
      visible: true,
      x: endPt.x,
      y: endPt.y,
      rotDeg: 0,
      worldH: ROAM_H * relScale,
      useTagLag: true,
      highlightBlend: 1,
    };
  }

  function computeTagCenterTarget(st, projScale, tagInfo) {
    const h = st.worldH * projScale;
    const tagH = h * 0.88;
    const tagW = tagH * tagInfo.aspectRatio;
    const classicCenterX = h * 0.52 + tagW * (0.5 - tagInfo.padRatioX);
    const classicCenterY = -h * 0.54 - tagH * (0.5 - tagInfo.padRatioY);

    if (st.highlightBlend >= 0.999) {
      return { offX: classicCenterX, offY: classicCenterY, tagW, tagH };
    }

    const tipRad = ((st.rotDeg + ARROW_NATURAL_TIP_DEG) * Math.PI) / 180;
    const tailX = -Math.cos(tipRad);
    const tailY = -Math.sin(tipRad);
    const boxHalfW = tagW * (0.5 - tagInfo.padRatioX);
    const boxHalfH = tagH * (0.5 - tagInfo.padRatioY);
    const roamCenterX = tailX * (0.86 * h + boxHalfW * 0.94);
    const roamCenterY = tailY * (0.86 * h + boxHalfH * 0.98);

    return {
      offX: lerp(roamCenterX, classicCenterX, st.highlightBlend),
      offY: lerp(roamCenterY, classicCenterY, st.highlightBlend),
      tagW,
      tagH,
    };
  }

  function renderAt(tSec) {
    const fullZ = LOCKED_INTRO_VISUAL.fullZ;
    const macroDist = LOCKED_INTRO_VISUAL.macroDistortion;
    const fullDist = LOCKED_INTRO_VISUAL.fullDistortion;
    const isMacroCut = tSec >= introTimeline.cutSec;

    if (!isMacroCut) {
      const s = springTrack.sample(tSec);
      const packBreath = smoothstep(introTimeline.packEndSec - 0.6, introTimeline.releaseSec, tSec) * (fullZ * 0.012);
      const camX = s.x;
      const camY = s.y;
      const camZ = s.z - packBreath;
      const followRoll = clamp(-s.vx * 0.0046, -0.04, 0.04);

      const distScale = camZ / Math.max(1, fullZ);
      const swayX = (Math.sin(tSec * 1.18) * 0.045 + Math.sin(tSec * 2.07 + 1.3) * 0.019) * distScale;
      const swayY = (Math.cos(tSec * 0.95 + 0.4) * 0.038 + Math.sin(tSec * 1.73 + 2.1) * 0.016) * distScale;
      const swayRoll = Math.sin(tSec * 0.87 + 0.7) * 0.0075 + Math.cos(tSec * 1.54) * 0.0034;

      camera.position.set(camX + swayX, camY + swayY, camZ);
      camera.lookAt(camX + swayX * 0.35, camY + swayY * 0.35, 0);
      camera.rotation.z += swayRoll + followRoll;

      const macroToFull = smoothstep(introTimeline.recenterSec, introTimeline.recenterSec + 0.75, tSec);
      post.uniforms.uDistortion.value = lerp(macroDist, fullDist, macroToFull);
      post.uniforms.uEdgeBlurPx.value = 0.0;
      post.uniforms.uDefocusPx.value = 0.0;
      post.uniforms.uChroma.value = 0.0018;
    } else {
      const mm = getMacroMetrics();
      const endMacroZ = mm.macroCamZ;
      const outroCam = sampleOutroCamera(tSec, mm);
      const swayX = (Math.sin(tSec * 1.12) * 0.014 + Math.sin(tSec * 2.05 + 1.1) * 0.006) * mm.camRatio * outroCam.swayWeight;
      const swayY = (Math.cos(tSec * 0.90 + 0.5) * 0.012 + Math.sin(tSec * 1.68 + 1.9) * 0.005) * mm.camRatio * outroCam.swayWeight;
      const swayRoll = Math.sin(tSec * 0.82 + 0.6) * 0.0028 * outroCam.swayWeight;

      const camX = swayX;
      const camY = MACRO_CENTER_Y + swayY - outroCam.camDropY;
      const lookX = swayX * 0.25;
      const lookY = MACRO_CENTER_Y + swayY * 0.25 - outroCam.camDropY;

      camera.position.set(camX, camY, endMacroZ);
      camera.lookAt(lookX, lookY, INPUT_PLANE_Z);
      camera.rotation.z += swayRoll;

      post.uniforms.uDistortion.value = macroDist * 0.82 * outroCam.distortWeight;
      post.uniforms.uEdgeBlurPx.value = 0.0;
      post.uniforms.uDefocusPx.value = 0.0;
      post.uniforms.uChroma.value = 0.0014 * outroCam.distortWeight;
    }
    post.uniforms.uTime.value = tSec;

    const caretPop = tSec < introTimeline.clickSec
      ? 0
      : snapCurve.progress(clamp((tSec - introTimeline.clickSec) / 0.13, 0, 1));
    typingMesh.visible = tSec >= introTimeline.clickSec - 0.001;

    if (typingMesh.visible) {
      const scrollUnits = sampleScrollUnits(tSec);
      let activeLineIndex = 0;
      const lineVisibleChars = [];
      const lineCharTimes = [];
      const lineHighlights = [];
      let isCurrentlyTyping = false;

      for (let idx = 0; idx < schedule.linePlans.length; idx += 1) {
        const plan = schedule.linePlans[idx];
        if (idx > 0 && tSec >= plan.scrollStartSec) {
          activeLineIndex = idx;
        }
        let vis = 0;
        for (let c = 0; c < plan.charTimes.length; c += 1) {
          if (tSec >= plan.charTimes[c]) vis = c + 1;
          else break;
        }
        lineVisibleChars.push(vis);
        lineCharTimes.push(plan.charTimes);

        if (tSec >= plan.typeStartSec && tSec <= plan.typeEndSec + 0.12) {
          isCurrentlyTyping = true;
        }

        let hlProgress = 0;
        let hlPop = 0;
        if (plan.highlight) {
          const m = plan.highlight;
          if (tSec >= m.pressStartSec) {
            hlPop = smoothstep(m.pressStartSec, m.dragStartSec, tSec);
            if (tSec >= m.dragStartSec) {
              const rawU = clamp((tSec - m.dragStartSec) / Math.max(0.02, m.dragEndSec - m.dragStartSec), 0, 1);
              hlProgress = HIGHLIGHT_DRAG_CURVE.progress(rawU);
            }
          }
        }
        lineHighlights.push({ progress: hlProgress, pop: hlPop });
      }

      const mmDraw = getMacroMetrics();
      let caretXOverride = null;
      const activePlan = schedule.linePlans[activeLineIndex];
      if (activeLineIndex > 0 && tSec >= activePlan.scrollStartSec && tSec < activePlan.typeStartSec) {
        const prevIdx = activeLineIndex - 1;
        const prevEndX = typingStage.getCaretLocalX(prevIdx, lineVisibleChars[prevIdx], mmDraw.textOffsetX);
        const newStartX = typingStage.getCaretLocalX(activeLineIndex, 0, mmDraw.textOffsetX);
        const u = clamp((tSec - activePlan.scrollStartSec) / Math.max(0.01, activePlan.typeStartSec - activePlan.scrollStartSec), 0, 1);
        caretXOverride = lerp(prevEndX, newStartX, LINE_SCROLL_CURVE.progress(u));
      }

      const blinkHz = clamp(Number(params.caretBlinkHz ?? 1.2), 0.4, 3.0);
      const blinkPhase = ((tSec - introTimeline.clickSec) * blinkHz) % 1;
      let caretAlpha = 1;
      if (blinkPhase < 0.46) caretAlpha = 1;
      else if (blinkPhase < 0.56) caretAlpha = 1 - (blinkPhase - 0.46) / 0.10;
      else if (blinkPhase < 0.90) caretAlpha = 0.08;
      else caretAlpha = 0.08 + 0.92 * ((blinkPhase - 0.90) / 0.10);

      const badge = sampleBadgeState(badgeEvents, tSec);

      typingStage.draw({
        tSec,
        textOffsetX: mmDraw.textOffsetX,
        textOffsetY: mmDraw.textOffsetY,
        activeLineIndex,
        scrollUnits,
        lineVisibleChars,
        lineCharTimes,
        lineHighlights,
        caretAlpha,
        caretPop,
        caretXOverride,
        activeTypingBoost: isCurrentlyTyping ? 1 : 0.2,
        badgeLabel: badge.label,
        badgePrevLabel: badge.prevLabel,
        badgeBlend: badge.blend,
      });
    }

    const mmProj = getMacroMetrics();
    const projScale = (camera.position.z - CURSOR_PLANE_Z) / Math.max(0.1, camera.position.z - INPUT_PLANE_Z);
    const projectRelAt = (wx, wy, tSample) => {
      if (!isMacroCut) {
        return {
          x: (wx - camera.position.x) * projScale,
          y: (wy - camera.position.y) * projScale,
        };
      }
      const oc = sampleOutroCamera(tSample, mmProj);
      const sampleCamY = MACRO_CENTER_Y - oc.camDropY;
      return {
        x: wx * projScale,
        y: (wy - sampleCamY) * projScale,
      };
    };
    const projectPoint = (wx, wy) => ({
      x: camera.position.x + (wx - camera.position.x) * projScale,
      y: camera.position.y + (wy - camera.position.y) * projScale,
    });

    for (let cIdx = 0; cIdx < cursorRigs.length; cIdx += 1) {
      const rig = cursorRigs[cIdx];
      const st = sampleCursorState(cIdx, tSec);
      if (!st.visible) {
        rig.arrowMesh.visible = false;
        rig.tagMesh.visible = false;
        continue;
      }

      const matched = projectPoint(st.x, st.y);
      const cursorWorldH = st.worldH * projScale;
      const planeSide = cursorWorldH * rig.texInfo.planeScaleRatio;
      const zBias = st.depthOrder != null ? st.depthOrder * 0.002 : cIdx * 0.004;
      const baseOrder = st.depthOrder != null ? 210 + st.depthOrder * 3 : 210 + cIdx * 4;

      rig.arrowMesh.visible = true;
      rig.arrowMesh.position.set(matched.x, matched.y, CURSOR_PLANE_Z + zBias);
      rig.arrowMesh.rotation.set(0, 0, (st.rotDeg * Math.PI) / 180);
      rig.arrowMesh.scale.set(planeSide, planeSide, 1);
      rig.arrowMesh.renderOrder = baseOrder + 1;
      rig.arrowMat.opacity = 1;

      const curTag = computeTagCenterTarget(st, projScale, rig.tagInfo);
      let tagCenter;
      if (st.useTagLag) {
        const startLagSec = TEAMMATE_ENTRY_SEC[cIdx];
        const laggedRel = evaluateLaggedTagAnchor(
          (tSample) => {
            const s = sampleCursorState(cIdx, tSample);
            const rel = projectRelAt(s.x, s.y, tSample);
            const tg = computeTagCenterTarget(s, projScale, rig.tagInfo);
            return { x: rel.x + tg.offX, y: rel.y + tg.offY };
          },
          tSec,
          { startSec: startLagSec, stiffness: 280, damping: 26, lookbackSec: 0.45, subHz: 120 },
        );
        tagCenter = {
          x: camera.position.x + laggedRel.x,
          y: camera.position.y + laggedRel.y,
        };
      } else {
        tagCenter = { x: matched.x + curTag.offX, y: matched.y + curTag.offY };
      }

      rig.tagMesh.visible = true;
      rig.tagMesh.position.set(tagCenter.x, tagCenter.y, CURSOR_PLANE_Z + zBias - 0.0015);
      rig.tagMesh.rotation.set(0, 0, 0);
      rig.tagMesh.scale.set(curTag.tagW, curTag.tagH, 1);
      rig.tagMesh.renderOrder = baseOrder;
      rig.tagMat.opacity = 1;
    }

    const cullY = -(currentHalfH * 1.65);
    for (let i = 0; i < cards.length; i += 1) {
      const { spec, mesh, mat } = cards[i];
      if (isMacroCut) {
        mesh.visible = false;
        continue;
      }
      const state = physics.sampleCard(i, tSec);
      if (!state || state.y < cullY) {
        mesh.visible = false;
        continue;
      }
      const popU = clamp((tSec - spec.appearSec) / spec.popDur, 0, 1);
      const popScale = lerp(0.28, 1.0, snapCurve.progress(popU));
      mesh.visible = true;
      mesh.position.set(state.x, state.y, i * 0.004);
      mesh.rotation.set(0, 0, state.rot);
      mesh.scale.set(popScale, popScale, 1);
      mat.opacity = clamp(popU * 4.5, 0, 1);
    }

    post.render(scene, camera);
  }

  return {
    renderAt,
    getMeta() {
      return { durationSec: schedule.durationSec };
    },
  };
}
