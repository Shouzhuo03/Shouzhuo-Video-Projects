import * as THREE from 'three';
import { drawPoolCursor } from '../../cursor/cursors.js';

const FONT_STACK = '"Video Sans", "Noto Sans CJK SC", "PingFang SC", "Apple Color Emoji", "Segoe UI Emoji", "Video Emoji", sans-serif';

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

function drawCommentBubbleIcon(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, -s * 0.04, s * 0.46, Math.PI * 0.72, Math.PI * 2.45);
  ctx.lineTo(-s * 0.46, s * 0.42);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawShareIcon(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.35, -s * 0.22, s * 0.14, -s * 0.18);
  ctx.lineTo(s * 0.14, -s * 0.44);
  ctx.lineTo(s * 0.52, -s * 0.02);
  ctx.lineTo(s * 0.14, s * 0.36);
  ctx.lineTo(s * 0.14, s * 0.12);
  ctx.quadraticCurveTo(-s * 0.18, s * 0.1, -s * 0.45, s * 0.34);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHeartIcon(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.42);
  ctx.bezierCurveTo(-s * 0.56, s * 0.05, -s * 0.56, -s * 0.46, -s * 0.24, -s * 0.46);
  ctx.bezierCurveTo(-s * 0.06, -s * 0.46, 0, -s * 0.28, 0, -s * 0.22);
  ctx.bezierCurveTo(0, -s * 0.28, s * 0.06, -s * 0.46, s * 0.24, -s * 0.46);
  ctx.bezierCurveTo(s * 0.56, -s * 0.46, s * 0.56, s * 0.05, 0, s * 0.42);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawBrokenHeartIcon(ctx, cx, cy, s) {
  drawHeartIcon(ctx, cx, cy, s);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.22);
  ctx.lineTo(-s * 0.1, -s * 0.02);
  ctx.lineTo(s * 0.08, s * 0.12);
  ctx.lineTo(-s * 0.04, s * 0.34);
  ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const chars = Array.from(text);
  const lines = [];
  let line = '';
  for (const ch of chars) {
    const next = line + ch;
    if (ctx.measureText(next).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function preloadAvatarImages(comments) {
  const map = new Map();
  const urls = Array.from(new Set(comments.map((c) => c.avatar).filter(Boolean)));
  await Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = async () => {
            try {
              if (typeof img.decode === 'function') await img.decode();
            } catch (_) {
            }
            map.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
  return map;
}

export function createCommentCardTexture(
  comment,
  { quality = 'preview', maxAnisotropy = 8, params = {}, avatarImage = null } = {},
) {
  const dpr = quality === '4k' ? 2.4 : quality === '1080' ? 1.8 : 1.45;
  const cardScale = Number(params.cardScale ?? 1.24);
  const radius = Number(params.cardRadius ?? 20);
  const cardBg = params.cardBg ?? '#16181f';
  const borderColor = params.cardBorderColor ?? '#ffffff';
  const borderAlpha = Number(params.cardBorderAlpha ?? 0.08);
  const borderWidth = Number(params.cardBorderWidth ?? 1.2);
  const userColor = params.cardUserColor ?? '#8b909e';
  const bodyColor = params.cardBodyColor ?? '#f4f6fa';
  const metaColor = params.cardMetaColor ?? '#6f7482';
  const shadowStrength = Number(params.cardShadow ?? 0.45);

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  const bodySize = 31;
  const userSize = 23;
  const metaSize = 21;

  mctx.font = `400 ${bodySize}px ${FONT_STACK}`;
  const maxTextW = 580;
  const lines = wrapText(mctx, comment.text, maxTextW);
  let longestLineW = 0;
  for (const ln of lines) {
    longestLineW = Math.max(longestLineW, mctx.measureText(ln).width);
  }
  mctx.font = `400 ${userSize}px ${FONT_STACK}`;
  const userW = mctx.measureText(comment.user).width;

  const avatarD = 60;
  const padL = 26;
  const padR = 32;
  const padT = 22;
  const padB = 20;
  const gapAvatarText = 18;
  const minActionRowW = 345;

  const textColW = Math.max(longestLineW + 10, userW + 10, minActionRowW);
  const cardW = Math.round(padL + avatarD + gapAvatarText + textColW + padR);
  const lineH = 42;
  const bodyH = lines.length * lineH;
  const cardH = Math.round(padT + 28 + 10 + bodyH + 16 + 26 + padB);

  const padOut = shadowStrength > 0.01 ? 22 : 10;
  const totalW = cardW + padOut * 2;
  const totalH = cardH + padOut * 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(totalW * dpr);
  canvas.height = Math.round(totalH * dpr);

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const cx = padOut;
  const cy = padOut;

  ctx.save();
  if (shadowStrength > 0.01) {
    ctx.shadowColor = `rgba(0, 0, 0, ${0.75 * shadowStrength})`;
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
  }
  roundRectPath(ctx, cx, cy, cardW, cardH, radius);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.restore();

  if (borderAlpha > 0.001 && borderWidth > 0.05) {
    ctx.save();
    roundRectPath(ctx, cx, cy, cardW, cardH, radius);
    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = hexToRgba(borderColor, borderAlpha);
    ctx.stroke();
    ctx.restore();
  }

  const avX = cx + padL + avatarD * 0.5;
  const avY = cy + padT + avatarD * 0.5 + 2;
  const avR = avatarD * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avX, avY, avR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const avGrad = ctx.createLinearGradient(
    avX - avR,
    avY - avR,
    avX + avR,
    avY + avR,
  );
  avGrad.addColorStop(0, comment.avatarBg[0]);
  avGrad.addColorStop(1, comment.avatarBg[1]);
  ctx.fillStyle = avGrad;
  ctx.fillRect(avX - avR, avY - avR, avatarD, avatarD);

  if (avatarImage && avatarImage.naturalWidth > 0 && avatarImage.naturalHeight > 0) {
    const iw = avatarImage.naturalWidth;
    const ih = avatarImage.naturalHeight;
    const side = Math.min(iw, ih);
    const sx = (iw - side) * 0.5;
    const sy = (ih - side) * 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(avatarImage, sx, sy, side, side, avX - avR, avY - avR, avatarD, avatarD);
  } else {
    ctx.fillStyle = 'rgba(244, 247, 255, 0.78)';
    ctx.font = `500 24px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(comment.avatarGlyph || '•', avX, avY + 1);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avX, avY, avR - 0.5, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.stroke();
  ctx.restore();

  const textX = cx + padL + avatarD + gapAvatarText;
  const userY = cy + padT + 14;
  ctx.save();
  ctx.fillStyle = userColor;
  ctx.font = `400 ${userSize}px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(comment.user, textX, userY);
  ctx.restore();

  const bodyStartY = cy + padT + 40 + lineH * 0.5;
  ctx.save();
  ctx.fillStyle = bodyColor;
  ctx.font = `400 ${bodySize}px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, textX, bodyStartY + idx * lineH);
  });
  ctx.restore();

  const actY = cy + padT + 40 + bodyH + 24;
  ctx.save();
  ctx.strokeStyle = metaColor;
  ctx.fillStyle = metaColor;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.font = `400 ${metaSize}px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let cursorX = textX;
  const iconSize = 20;

  drawCommentBubbleIcon(ctx, cursorX + 10, actY, iconSize);
  cursorX += 26;
  ctx.fillText('回复', cursorX, actY + 0.5);
  cursorX += 64;

  drawShareIcon(ctx, cursorX + 10, actY, iconSize);
  cursorX += 26;
  ctx.fillText('分享', cursorX, actY + 0.5);
  cursorX += 66;

  drawHeartIcon(ctx, cursorX + 10, actY, iconSize);
  cursorX += 25;
  const likesStr = String(comment.likes ?? 0);
  ctx.fillText(likesStr, cursorX, actY + 0.5);
  cursorX += ctx.measureText(likesStr).width + 26;

  drawBrokenHeartIcon(ctx, cursorX + 10, actY, iconSize);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, maxAnisotropy);
  texture.needsUpdate = true;

  const pxToWorld = (2.42 / 620) * cardScale;

  return {
    texture,
    worldW: totalW * pxToWorld,
    worldH: totalH * pxToWorld,
    cardWorldW: cardW * pxToWorld,
    cardWorldH: cardH * pxToWorld,
  };
}

export function createCursorTexture({ quality = 'preview', maxAnisotropy = 8, params = {} } = {}) {
  const dpr = quality === '4k' ? 2.0 : quality === '1080' ? 1.5 : 1.25;
  const logicalSize = 512;
  const drawSize = 224;
  const accentBlue = params.accentBlue ?? '#2f81f7';

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalSize * dpr);
  canvas.height = Math.round(logicalSize * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  drawPoolCursor(ctx, {
    kind: 'arrow',
    x: logicalSize * 0.5,
    y: logicalSize * 0.5,
    size: drawSize,
    tiltDeg: 0,
    scale: 1,
    shadow: true,
    outerColor: '#ffffff',
    innerColor: accentBlue,
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, maxAnisotropy);
  texture.needsUpdate = true;

  return {
    texture,
    planeScaleRatio: logicalSize / drawSize,
  };
}

export function createCursorTagTexture({ quality = 'preview', maxAnisotropy = 8, params = {} } = {}) {
  const dpr = quality === '4k' ? 2.2 : quality === '1080' ? 1.8 : 1.4;
  const label = String(params.cursorTagText ?? '守拙').trim() || '守拙';
  const accentBlue = params.accentBlue ?? '#2f81f7';

  const fontSize = 46;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = `600 ${fontSize}px ${FONT_STACK}`;
  const textW = mctx.measureText(label).width;

  const padX = 34;
  const boxH = 82;
  const boxW = Math.max(132, Math.round(textW + padX * 2));
  const padOut = 22;
  const totalW = boxW + padOut * 2;
  const totalH = boxH + padOut * 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(totalW * dpr);
  canvas.height = Math.round(totalH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, padOut, padOut, boxW, boxH, 18);
  ctx.fillStyle = accentBlue;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${fontSize}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, totalW * 0.5, totalH * 0.5 + 1);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, maxAnisotropy);
  texture.needsUpdate = true;

  return {
    texture,
    aspectRatio: totalW / totalH,
    padRatioX: padOut / totalW,
    padRatioY: padOut / totalH,
  };
}
