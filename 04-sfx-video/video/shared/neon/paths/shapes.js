import * as THREE from 'three';
import { StrokePathBuilder } from './geometry.js';
export function buildNeonShape(name, size = 1.0, aspect = 1.0, rotation = 0) {
    const b = new StrokePathBuilder();
    const r = size * 0.5;
    switch (name) {
        case 'sparkle': {
            const rx = r * 1.18 * aspect;
            const ry = r * 1.18;
            const c = 0.23;  
            b.moveTo(0, ry)
                .quadTo(rx * c, ry * c, rx, 0, 22)
                .quadTo(rx * c, -ry * c, 0, -ry, 22)
                .quadTo(-rx * c, -ry * c, -rx, 0, 22)
                .quadTo(-rx * c, ry * c, 0, ry, 22)
                .closePath();
            break;
        }
        case 'circle': {
            b.arc(0, 0, r * aspect, r, 0, Math.PI * 2, 48, false).closePath();
            break;
        }
        case 'roundedRect': {
            const hw = r * 1.55 * aspect;
            const hh = r * 0.92;
            const cr = Math.min(hw, hh) * 0.32;
            b.moveTo(-hw + cr, hh)
                .lineTo(hw - cr, hh)
                .arc(hw - cr, hh - cr, cr, cr, Math.PI / 2, 0, 12)
                .lineTo(hw, -hh + cr)
                .arc(hw - cr, -hh + cr, cr, cr, 0, -Math.PI / 2, 12)
                .lineTo(-hw + cr, -hh)
                .arc(-hw + cr, -hh + cr, cr, cr, -Math.PI / 2, -Math.PI, 12)
                .lineTo(-hw, hh - cr)
                .arc(-hw + cr, hh - cr, cr, cr, Math.PI, Math.PI / 2, 12)
                .closePath();
            break;
        }
        case 'heart': {
            const s = r * 1.05;
            b.moveTo(0, -s * 0.88)
                .cubicTo(s * 1.25, -s * 0.12, s * 1.12, s * 0.98, 0, s * 0.42, 28)
                .cubicTo(-s * 1.12, s * 0.98, -s * 1.25, -s * 0.12, 0, -s * 0.88, 28)
                .closePath();
            break;
        }
        case 'bolt': {
            const sx = r * aspect;
            const sy = r;
            b.moveTo(sx * 0.25, sy * 1.08)
                .lineTo(-sx * 0.48, sy * 0.04)
                .lineTo(sx * 0.08, sy * 0.04)
                .lineTo(-sx * 0.25, -sy * 1.08)
                .lineTo(sx * 0.52, -sy * 0.06)
                .lineTo(-sx * 0.04, -sy * 0.06)
                .closePath();
            break;
        }
        case 'arrow': {
            const w = r * 1.45 * aspect;
            const h = r * 0.68;
            b.moveTo(-w, 0).lineTo(w * 0.86, 0);
            b.setZ(0.045)
                .moveTo(w * 0.22, h)
                .lineTo(w, 0)
                .lineTo(w * 0.22, -h);
            break;
        }
        case 'hexagon': {
            const sides = 6;
            for (let i = 0; i < sides; i++) {
                const a = (i / sides) * Math.PI * 2 - Math.PI / 6;
                const x = Math.cos(a) * r * aspect;
                const y = Math.sin(a) * r;
                if (i === 0)
                    b.moveTo(x, y);
                else
                    b.lineTo(x, y);
            }
            b.closePath();
            break;
        }
        case 'star': {
            const pts = 5;
            const rOuter = r * 1.12;
            const rInner = rOuter * 0.44;
            for (let i = 0; i < pts * 2; i++) {
                const a = Math.PI / 2 + (i * Math.PI) / pts;
                const rad = i % 2 === 0 ? rOuter : rInner;
                const x = Math.cos(a) * rad * aspect;
                const y = Math.sin(a) * rad;
                if (i === 0)
                    b.moveTo(x, y);
                else
                    b.lineTo(x, y);
            }
            b.closePath();
            break;
        }
        case 'infinity': {
            const steps = 64;
            const a = r * 1.25 * aspect;
            const hh = r * 0.68;
            for (let i = 0; i <= steps; i++) {
                const t = (i / steps) * Math.PI * 2;
                const denom = 1 + Math.sin(t) * Math.sin(t);
                const x = (a * Math.cos(t)) / denom;
                const y = (hh * Math.sin(t) * Math.cos(t) * 1.75) / denom;
                const z = Math.sin(t) * 0.04;
                if (i === 0)
                    b.moveTo(x, y, z);
                else
                    b.lineTo(x, y, z);
            }
            b.closePath();
            break;
        }
        case 'brackets': {
            const w = r * 1.15 * aspect;
            const h = r * 0.66;
            b.moveTo(-w * 0.45, h).lineTo(-w, 0).lineTo(-w * 0.45, -h);
            b.moveTo(w * 0.16, h * 1.12).lineTo(-w * 0.16, -h * 1.12);
            b.moveTo(w * 0.45, h).lineTo(w, 0).lineTo(w * 0.45, -h);
            break;
        }
        case 'deepseekWhale': {
            const sx = r * aspect;
            const sy = r * 0.84;

            b.setZ(0.0)
                .moveTo(sx * 0.22, sy * -0.74)
                .cubicTo(sx * -0.22, sy * -0.88, sx * -0.82, sy * -0.68, sx * -0.96, sy * -0.06, 26)
                .cubicTo(sx * -1.04, sy * 0.44, sx * -0.66, sy * 0.84, sx * -0.14, sy * 0.80, 24)
                .cubicTo(sx * -0.02, sy * 0.80, sx * 0.05, sy * 0.84, sx * 0.10, sy * 0.89, 10)
                .cubicTo(sx * 0.04, sy * 0.72, sx * 0.06, sy * 0.58, sx * 0.18, sy * 0.46, 14)
                .cubicTo(sx * 0.28, sy * 0.34, sx * 0.38, sy * 0.28, sx * 0.46, sy * 0.34, 12)
                .cubicTo(sx * 0.50, sy * 0.44, sx * 0.38, sy * 0.70, sx * 0.46, sy * 0.94, 18)
                .cubicTo(sx * 0.58, sy * 0.74, sx * 0.74, sy * 0.64, sx * 0.90, sy * 0.70, 14)
                .cubicTo(sx * 0.98, sy * 0.74, sx * 1.04, sy * 0.80, sx * 1.08, sy * 0.84, 10)
                .cubicTo(sx * 1.06, sy * 0.54, sx * 0.90, sy * 0.38, sx * 0.68, sy * 0.30, 16)
                .cubicTo(sx * 0.64, sy * 0.02, sx * 0.56, sy * -0.26, sx * 0.48, sy * -0.44, 18)
                .cubicTo(sx * 0.53, sy * -0.54, sx * 0.61, sy * -0.61, sx * 0.72, sy * -0.65, 12)
                .cubicTo(sx * 0.56, sy * -0.73, sx * 0.40, sy * -0.73, sx * 0.26, sy * -0.67, 12);

            b.setZ(0.022)
                .moveTo(sx * -0.88, sy * 0.22)
                .cubicTo(sx * -0.44, sy * 0.24, sx * -0.14, sy * -0.06, sx * 0.12, sy * -0.34, 22)
                .cubicTo(sx * 0.28, sy * -0.53, sx * 0.46, sy * -0.63, sx * 0.66, sy * -0.65, 14);

            b.setZ(0.026)
                .moveTo(sx * -0.52, sy * -0.60)
                .cubicTo(sx * -0.42, sy * -0.44, sx * -0.32, sy * -0.40, sx * -0.24, sy * -0.50, 14)
                .cubicTo(sx * -0.14, sy * -0.60, sx * 0.00, sy * -0.69, sx * 0.18, sy * -0.69, 14);

            b.setZ(0.032)
                .moveTo(sx * 0.08, sy * 0.06)
                .cubicTo(sx * 0.18, sy * 0.11, sx * 0.30, sy * 0.02, sx * 0.29, sy * -0.11, 14)
                .cubicTo(sx * 0.21, sy * -0.16, sx * 0.10, sy * -0.08, sx * 0.08, sy * 0.06, 14)
                .closePath();
            break;
        }
    }
    const polylines = b.build();
    if (Math.abs(rotation) > 1e-5) {
        const cosR = Math.cos(rotation);
        const sinR = Math.sin(rotation);
        for (const pl of polylines) {
            for (const p of pl.points) {
                const nx = p.x * cosR - p.y * sinR;
                const ny = p.x * sinR + p.y * cosR;
                p.x = nx;
                p.y = ny;
            }
        }
    }
    return polylines;
}
export function parseSvgPathToPolylines(d, targetSize = 1.0) {
    const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
    if (!tokens)
        return [];
    const builder = new StrokePathBuilder();
    let i = 0;
    let cmd = '';
    let cx = 0;
    let cy = 0;
    let sx = 0;
    let sy = 0;
    const nextNum = () => parseFloat(tokens[i++] ?? '0');
    const isCmd = (tok) => !!tok && /^[a-zA-Z]$/.test(tok);
    while (i < tokens.length) {
        if (isCmd(tokens[i])) {
            cmd = tokens[i++];
        }
        switch (cmd) {
            case 'M': {
                cx = nextNum();
                cy = nextNum();
                sx = cx;
                sy = cy;
                builder.moveTo(cx, -cy);
                cmd = 'L';
                break;
            }
            case 'm': {
                cx += nextNum();
                cy += nextNum();
                sx = cx;
                sy = cy;
                builder.moveTo(cx, -cy);
                cmd = 'l';
                break;
            }
            case 'L': {
                cx = nextNum();
                cy = nextNum();
                builder.lineTo(cx, -cy);
                break;
            }
            case 'l': {
                cx += nextNum();
                cy += nextNum();
                builder.lineTo(cx, -cy);
                break;
            }
            case 'H': {
                cx = nextNum();
                builder.lineTo(cx, -cy);
                break;
            }
            case 'h': {
                cx += nextNum();
                builder.lineTo(cx, -cy);
                break;
            }
            case 'V': {
                cy = nextNum();
                builder.lineTo(cx, -cy);
                break;
            }
            case 'v': {
                cy += nextNum();
                builder.lineTo(cx, -cy);
                break;
            }
            case 'Q': {
                const qx = nextNum();
                const qy = nextNum();
                cx = nextNum();
                cy = nextNum();
                builder.quadTo(qx, -qy, cx, -cy);
                break;
            }
            case 'q': {
                const qx = cx + nextNum();
                const qy = cy + nextNum();
                cx += nextNum();
                cy += nextNum();
                builder.quadTo(qx, -qy, cx, -cy);
                break;
            }
            case 'C': {
                const c1x = nextNum();
                const c1y = nextNum();
                const c2x = nextNum();
                const c2y = nextNum();
                cx = nextNum();
                cy = nextNum();
                builder.cubicTo(c1x, -c1y, c2x, -c2y, cx, -cy);
                break;
            }
            case 'c': {
                const c1x = cx + nextNum();
                const c1y = cy + nextNum();
                const c2x = cx + nextNum();
                const c2y = cy + nextNum();
                cx += nextNum();
                cy += nextNum();
                builder.cubicTo(c1x, -c1y, c2x, -c2y, cx, -cy);
                break;
            }
            case 'Z':
            case 'z': {
                cx = sx;
                cy = sy;
                builder.closePath();
                cmd = '';
                break;
            }
            default: {
                i++;
                break;
            }
        }
    }
    const raw = builder.build();
    if (raw.length === 0)
        return raw;
    const box = new THREE.Box3();
    for (const pl of raw) {
        for (const p of pl.points)
            box.expandByPoint(p);
    }
    const center = new THREE.Vector3();
    const dims = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(dims);
    const maxDim = Math.max(dims.x, dims.y, 1e-4);
    const scale = targetSize / maxDim;
    for (const pl of raw) {
        for (const p of pl.points) {
            p.sub(center).multiplyScalar(scale);
        }
    }
    return raw;
}
