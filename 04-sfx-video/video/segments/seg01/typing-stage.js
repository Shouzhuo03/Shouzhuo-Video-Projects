import * as THREE from 'three';

const FONT_STACK = '"Video Sans", "Noto Sans CJK SC", "PingFang SC", sans-serif';

export const SCRIPT_LINES_RAW = [
  { id: 'line1', raw: '所以我做了一个', typingLabel: '打字中', pauseLabel: '思考中' },
  { id: 'line2', raw: '【音效skill。】', typingLabel: '输入中', highlightLabel: '划重点', pauseLabel: '思考中' },
  { id: 'line3', raw: '你肯定猜到', typingLabel: '打字中', pauseLabel: '构思中' },
  { id: 'line4', raw: '这个视频的音效', typingLabel: '输出中', pauseLabel: '打字中' },
  { id: 'line5', raw: '就是【Ai配的】', typingLabel: '输出中', highlightLabel: '标记中', pauseLabel: '思考中' },
  { id: 'line6', raw: '问题是', typingLabel: '酝酿中', pauseLabel: '思考中' },
  { id: 'line7', raw: '那个【AI？】', typingLabel: '提问中', highlightLabel: '划重点', pauseLabel: '思考中' },
];

export function parseScriptLines() {
  return SCRIPT_LINES_RAW.map((item, idx) => {
    const raw = item.raw;
    const openIdx = raw.indexOf('【');
    const closeIdx = raw.indexOf('】');
    let text = raw;
    let highlight = null;

    if (openIdx !== -1 && closeIdx !== -1 && closeIdx > openIdx) {
      const before = raw.slice(0, openIdx);
      const inner = raw.slice(openIdx + 1, closeIdx);
      const after = raw.slice(closeIdx + 1);
      text = before + inner + after;
      const startChar = Array.from(before).length;
      const innerChars = Array.from(inner).length;
      highlight = {
        startChar,
        endChar: startChar + innerChars,
        text: inner,
      };
    }

    return {
      index: idx,
      id: item.id,
      raw,
      text,
      chars: Array.from(text),
      highlight,
      typingLabel: item.typingLabel || '打字中',
      highlightLabel: item.highlightLabel || '划重点',
      pauseLabel: item.pauseLabel || '思考中',
    };
  });
}

function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || '#ffffff').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function parseHexRgb(hex) {
  const clean = String(hex || '#ffffff').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function mixRgbCss(rgbA, rgbB, t) {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(rgbA[0] + (rgbB[0] - rgbA[0]) * k);
  const g = Math.round(rgbA[1] + (rgbB[1] - rgbA[1]) * k);
  const b = Math.round(rgbA[2] + (rgbB[2] - rgbA[2]) * k);
  return `rgb(${r}, ${g}, ${b})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function createMacroTypingStage({
  quality = 'preview',
  maxAnisotropy = 8,
  accentBlue = '#2f81f7',
  textColor = '#ffffff',
  macroCenterY = -0.72,
} = {}) {
  const dpr = quality === '4k' ? 2.1 : quality === '1080' ? 1.5 : 1.15;
  const pxToWorld = 3.80 / 1600;
  const logicalW = 2800;
  const logicalH = 1600;
  const worldW = logicalW * pxToWorld;
  const worldH = logicalH * pxToWorld;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * dpr);
  canvas.height = Math.round(logicalH * dpr);
  const ctx = canvas.getContext('2d');

  const lines = parseScriptLines();
  const fontSize = 76;
  const lineStepY = 148;

  function getOriginLocal(textOffsetX = -0.57, textOffsetY = -0.27) {
    return {
      textStartX: logicalW * 0.5 + Number(textOffsetX) / pxToWorld,
      activeLineY: logicalH * 0.5 - Number(textOffsetY) / pxToWorld,
    };
  }

  const whiteRgb = parseHexRgb(textColor);
  const blueRgb = parseHexRgb(accentBlue);
  const glowBlueRgb = [
    Math.min(255, Math.round(blueRgb[0] * 0.65 + 115)),
    Math.min(255, Math.round(blueRgb[1] * 0.72 + 95)),
    Math.min(255, Math.round(blueRgb[2] * 0.85 + 48)),
  ];

  function mixReflectionColor(m) {
    const k = clamp(m, 0, 1);
    if (k < 0.55) return mixRgbCss(whiteRgb, glowBlueRgb, k / 0.55);
    return mixRgbCss(glowBlueRgb, blueRgb, (k - 0.55) / 0.45);
  }

  ctx.save();
  ctx.font = `500 ${fontSize}px ${FONT_STACK}`;
  const lineMetrics = lines.map((ln) => {
    const charX = [0];
    for (let i = 1; i <= ln.chars.length; i += 1) {
      charX.push(ctx.measureText(ln.chars.slice(0, i).join('')).width);
    }
    let highlightRel = null;
    if (ln.highlight) {
      const lx = charX[ln.highlight.startChar];
      const rx = charX[ln.highlight.endChar];
      highlightRel = {
        leftRel: lx - 5,
        rightRel: rx + 5,
      };
    }
    return {
      charX,
      totalW: charX[ln.chars.length] || 0,
      highlightRel,
    };
  });
  ctx.restore();

  function localToWorld(lx, ly) {
    return {
      x: ((lx / logicalW) - 0.5) * worldW,
      y: macroCenterY + (0.5 - (ly / logicalH)) * worldH,
    };
  }

  function getClickWorld(textOffsetX = -0.57, textOffsetY = -0.27) {
    const { textStartX, activeLineY } = getOriginLocal(textOffsetX, textOffsetY);
    return localToWorld(textStartX + 4, activeLineY + 2);
  }

  function getLineY(lineIndex, scrollUnits, textOffsetY = -0.27) {
    const { activeLineY } = getOriginLocal(0, textOffsetY);
    return activeLineY - (scrollUnits - lineIndex) * lineStepY;
  }

  function getKeywordWorldBounds(lineIndex, scrollUnits, textOffsetX = -0.57, textOffsetY = -0.27) {
    const m = lineMetrics[lineIndex];
    if (!m || !m.highlightRel) return null;
    const { textStartX } = getOriginLocal(textOffsetX, textOffsetY);
    const ly = getLineY(lineIndex, scrollUnits, textOffsetY);
    const leftX = textStartX + m.highlightRel.leftRel;
    const rightX = textStartX + m.highlightRel.rightRel;
    const pStart = localToWorld(leftX, ly);
    const pEnd = localToWorld(rightX, ly);
    const pTop = localToWorld(leftX, ly - fontSize * 0.56);
    const pBot = localToWorld(rightX, ly + fontSize * 0.54);
    return {
      startX: pStart.x,
      endX: pEnd.x,
      midY: pStart.y,
      topY: pTop.y,
      bottomY: pBot.y,
    };
  }

  function getCaretLocalX(lineIndex, visibleChars, textOffsetX = -0.57) {
    const { textStartX } = getOriginLocal(textOffsetX, 0);
    const m = lineMetrics[lineIndex];
    if (!m) return textStartX;
    const n = clamp(visibleChars, 0, lines[lineIndex].chars.length);
    return textStartX + (m.charX[n] || 0) + (n > 0 ? 7 : 0);
  }

  function computeLineOpacity(aboveRows) {
    if (aboveRows <= 0.001) return 1.0;
    if (aboveRows <= 1.0) {
      return 1.0 - (1.0 - 0.36) * aboveRows;
    }
    if (aboveRows <= 2.0) {
      return 0.36 - (0.36 - 0.22) * (aboveRows - 1.0);
    }
    if (aboveRows <= 3.0) {
      return 0.22 - (0.22 - 0.12) * (aboveRows - 2.0);
    }
    return Math.max(0.0, 0.12 * (1 - (aboveRows - 3.0) / 1.1));
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, maxAnisotropy);

  function drawHighlightBox(ctxRef, hlPx, ly, progress, popScale, lineAlpha) {
    if (progress <= 0.001 && popScale <= 0.001) return;
    const boxTop = ly - fontSize * 0.57;
    const boxBottom = ly + fontSize * 0.54;
    const boxH = boxBottom - boxTop;
    const leftX = hlPx.leftX;
    const curRightX = leftX + (hlPx.rightX - leftX) * clamp(progress, 0, 1);

    if (curRightX > leftX + 1) {
      ctxRef.save();
      ctxRef.globalAlpha = lineAlpha;
      ctxRef.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctxRef.fillRect(leftX, boxTop, curRightX - leftX, boxH);
      ctxRef.restore();
    }
  }

  function drawHighlightHandles(ctxRef, hlPx, ly, progress, popScale, lineAlpha) {
    if (progress <= 0.001 && popScale <= 0.001) return;
    const boxTop = ly - fontSize * 0.57;
    const boxBottom = ly + fontSize * 0.54;
    const boxH = boxBottom - boxTop;
    const leftX = hlPx.leftX;
    const curRightX = leftX + (hlPx.rightX - leftX) * clamp(progress, 0, 1);
    const barW = Math.max(4.6, fontSize * 0.068);
    const knobR = fontSize * 0.225;

    ctxRef.save();
    ctxRef.globalAlpha = lineAlpha * clamp(popScale, 0, 1);
    ctxRef.fillStyle = '#ffffff';

    roundRectPath(ctxRef, leftX - barW * 0.5, boxTop, barW, boxH, barW * 0.5);
    ctxRef.fill();
    ctxRef.beginPath();
    ctxRef.arc(leftX, boxTop - knobR * 0.42, knobR * clamp(0.45 + 0.55 * popScale, 0, 1), 0, Math.PI * 2);
    ctxRef.fill();

    if (progress > 0.01) {
      const rightAlpha = clamp(progress * 8, 0, 1);
      ctxRef.globalAlpha = lineAlpha * rightAlpha * clamp(popScale, 0, 1);
      roundRectPath(ctxRef, curRightX - barW * 0.5, boxTop, barW, boxH, barW * 0.5);
      ctxRef.fill();
      ctxRef.beginPath();
      ctxRef.arc(curRightX, boxBottom + knobR * 0.42, knobR * clamp(0.45 + 0.55 * rightAlpha, 0, 1), 0, Math.PI * 2);
      ctxRef.fill();
    }

    ctxRef.restore();
  }

  function drawStatusBadge(ctxRef, { caretX, caretTop, caretPop, label, prevLabel, labelBlend, tSec }) {
    if (caretPop <= 0.005) return;
    const tagFontSize = Math.round(fontSize * 0.43);
    ctxRef.save();
    ctxRef.font = `600 ${tagFontSize}px ${FONT_STACK}`;

    const curTextW = ctxRef.measureText(label).width;
    const prevTextW = prevLabel ? ctxRef.measureText(prevLabel).width : curTextW;
    const textW = prevTextW + (curTextW - prevTextW) * clamp(labelBlend, 0, 1);

    const dotR = Math.max(3.2, tagFontSize * 0.115);
    const dotGap = dotR * 3.1;
    const dotsBlockW = dotR * 2 + dotGap * 2 + Math.round(tagFontSize * 0.24);

    const tagPadX = Math.round(tagFontSize * 0.56);
    const tagH = Math.round(tagFontSize * 1.72);
    const tagW = Math.round(textW + dotsBlockW + tagPadX * 2);
    const tagR = Math.round(tagH * 0.26);

    const maxTagX = logicalW - 40 - tagW;
    const tagX = Math.min(maxTagX, caretX - 1);
    const tagY = caretTop - tagH - Math.round(fontSize * 0.14);

    const popScale = 0.78 + 0.22 * caretPop;
    ctxRef.globalAlpha = clamp(caretPop, 0, 1);
    ctxRef.translate(tagX, tagY + tagH);
    ctxRef.scale(popScale, popScale);
    ctxRef.translate(-tagX, -(tagY + tagH));

    ctxRef.shadowColor = 'rgba(0, 0, 0, 0.48)';
    ctxRef.shadowBlur = 14;
    ctxRef.shadowOffsetY = 4;
    roundRectPath(ctxRef, tagX, tagY, tagW, tagH, tagR);
    ctxRef.fillStyle = accentBlue;
    ctxRef.fill();

    ctxRef.shadowColor = 'transparent';
    ctxRef.save();
    roundRectPath(ctxRef, tagX, tagY, tagW, tagH, tagR);
    ctxRef.clip();

    const textStart = tagX + tagPadX;
    const textCenterY = tagY + tagH * 0.53;
    ctxRef.textAlign = 'left';
    ctxRef.textBaseline = 'middle';

    if (prevLabel && prevLabel !== label && labelBlend < 0.999) {
      const b = clamp(labelBlend, 0, 1);
      const slidePx = tagFontSize * 0.42;
      ctxRef.fillStyle = `rgba(255, 255, 255, ${1 - b})`;
      ctxRef.fillText(prevLabel, textStart, textCenterY - slidePx * b);
      ctxRef.fillStyle = `rgba(255, 255, 255, ${b})`;
      ctxRef.fillText(label, textStart, textCenterY + slidePx * (1 - b));
    } else {
      ctxRef.fillStyle = '#ffffff';
      ctxRef.fillText(label, textStart, textCenterY);
    }

    const dotsOriginX = textStart + textW + Math.round(tagFontSize * 0.26) + dotR;
    const dotsBaseY = tagY + tagH * 0.62;
    const bounceAmp = tagFontSize * 0.20;
    const cycleHz = 1.65;

    for (let d = 0; d < 3; d += 1) {
      const phase = ((tSec * cycleHz - d * 0.16) % 1 + 1) % 1;
      let wave = 0;
      if (phase < 0.58) {
        const u = phase / 0.58;
        wave = Math.sin(Math.PI * u);
      }
      const dy = -bounceAmp * Math.pow(wave, 1.35);
      const dotAlpha = 0.48 + 0.52 * wave;
      const r = dotR * (0.88 + 0.20 * wave);

      ctxRef.beginPath();
      ctxRef.fillStyle = `rgba(255, 255, 255, ${dotAlpha.toFixed(3)})`;
      ctxRef.arc(dotsOriginX + d * dotGap, dotsBaseY + dy, r, 0, Math.PI * 2);
      ctxRef.fill();
    }

    ctxRef.restore();
    ctxRef.restore();
  }

  function draw({
    tSec = 0,
    textOffsetX = -0.57,
    textOffsetY = -0.27,
    activeLineIndex = 0,
    scrollUnits = 0,
    lineVisibleChars = [],
    lineCharTimes = [],
    lineHighlights = [],
    caretAlpha = 1,
    caretPop = 0,
    caretXOverride = null,
    activeTypingBoost = 0,
    badgeLabel = '打字中',
    badgePrevLabel = null,
    badgeBlend = 1,
  } = {}) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    const { textStartX, activeLineY } = getOriginLocal(textOffsetX, textOffsetY);
    const activeIdx = clamp(activeLineIndex, 0, lines.length - 1);
    const activeVis = lineVisibleChars[activeIdx] || 0;
    const rawCaretX = getCaretLocalX(activeIdx, activeVis, textOffsetX);
    const caretX = caretXOverride != null ? caretXOverride : rawCaretX;

    for (let idx = 0; idx < lines.length; idx += 1) {
      const visCount = lineVisibleChars[idx] || 0;
      if (visCount <= 0) continue;

      const aboveRows = scrollUnits - idx;
      const lineAlpha = computeLineOpacity(aboveRows);
      if (lineAlpha <= 0.005) continue;

      const ly = getLineY(idx, scrollUnits, textOffsetY);
      if (ly < -120 || ly > logicalH + 120) continue;

      const ln = lines[idx];
      const metric = lineMetrics[idx];
      const hlState = lineHighlights[idx] || { progress: 0, pop: 0 };
      const hlPx = metric.highlightRel
        ? { leftX: textStartX + metric.highlightRel.leftRel, rightX: textStartX + metric.highlightRel.rightRel }
        : null;

      if (hlPx && (hlState.progress > 0.001 || hlState.pop > 0.001)) {
        drawHighlightBox(ctx, hlPx, ly, hlState.progress, hlState.pop, lineAlpha);
      }

      ctx.save();
      ctx.globalAlpha = lineAlpha;
      ctx.font = `500 ${fontSize}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const isActiveLine = idx === activeIdx && aboveRows < 0.35;
      const cTimes = lineCharTimes[idx] || [];
      const reachPx = fontSize * 2.9;
      const activity = 0.25 + 0.75 * activeTypingBoost;

      for (let i = 0; i < visCount; i += 1) {
        const ch = ln.chars[i];
        if (ch === ' ') continue;
        const lx = textStartX + metric.charX[i];
        const rx = textStartX + metric.charX[i + 1];

        if (!isActiveLine) {
          ctx.fillStyle = textColor;
        } else {
          const age = Math.max(0, tSec - (cTimes[i] ?? tSec));
          const fresh = Math.exp(-age / 0.34);
          const dL = Math.max(0, caretX - lx);
          const dR = Math.max(0, caretX - rx);
          const proxL = Math.pow(Math.max(0, 1 - dL / reachPx), 1.55);
          const proxR = Math.pow(Math.max(0, 1 - dR / reachPx), 1.55);
          const mL = clamp(proxL * (0.45 * activity + 0.72 * fresh), 0, 1);
          const mR = clamp(proxR * (0.45 * activity + 0.72 * fresh), 0, 1);

          if (mL < 0.015 && mR < 0.015) {
            ctx.fillStyle = textColor;
          } else {
            const grad = ctx.createLinearGradient(lx, 0, Math.max(lx + 1, rx), 0);
            grad.addColorStop(0, mixReflectionColor(mL));
            grad.addColorStop(1, mixReflectionColor(mR));
            ctx.fillStyle = grad;
          }
        }
        ctx.fillText(ch, lx, ly);
      }
      ctx.restore();

      if (hlPx && (hlState.progress > 0.001 || hlState.pop > 0.001)) {
        drawHighlightHandles(ctx, hlPx, ly, hlState.progress, hlState.pop, lineAlpha);
      }
    }

    if (caretPop > 0.005) {
      const caretW = Math.max(5.0, fontSize * 0.072);
      const caretH = fontSize * 1.38;
      const caretTop = activeLineY - caretH * 0.49;

      if (caretAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = clamp(caretAlpha * Math.min(1, caretPop), 0, 1);
        ctx.shadowColor = hexToRgba(accentBlue, 0.56);
        ctx.shadowBlur = 15;
        roundRectPath(ctx, caretX, caretTop, caretW, caretH, caretW * 0.45);
        ctx.fillStyle = accentBlue;
        ctx.fill();
        ctx.restore();
      }

      drawStatusBadge(ctx, {
        caretX,
        caretTop,
        caretPop,
        label: badgeLabel,
        prevLabel: badgePrevLabel,
        labelBlend: badgeBlend,
        tSec,
      });
    }

    ctx.restore();
    texture.needsUpdate = true;
  }

  draw({ tSec: 0, caretPop: 0 });

  return {
    texture,
    lines,
    worldW,
    worldH,
    logicalW,
    logicalH,
    getClickWorld,
    localToWorld,
    getLineY,
    getCaretLocalX,
    getKeywordWorldBounds,
    draw,
    dispose() {
      texture.dispose();
    },
  };
}
