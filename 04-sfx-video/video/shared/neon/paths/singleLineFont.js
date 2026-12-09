import * as THREE from 'three';
import { StrokePathBuilder } from './geometry.js';
const PI = Math.PI;
const TAU = Math.PI * 2;
const Z_CROSS = 0.055;  
export const SINGLE_LINE_GLYPHS = {
    ' ': { advance: 0.42, build: () => { } },
    A: {
        advance: 0.72,
        build: (b) => {
            b.moveTo(0.02, 0).lineTo(0.36, 1.0).lineTo(0.70, 0);
            b.setZ(Z_CROSS).moveTo(0.18, 0.34).lineTo(0.54, 0.34);
        },
    },
    B: {
        advance: 0.66,
        build: (b) => {
            b.moveTo(0.04, 0).lineTo(0.04, 1.0);
            b.lineTo(0.36, 1.0)
                .arc(0.36, 0.76, 0.24, 0.24, PI / 2, -PI / 2, 18)
                .lineTo(0.12, 0.52);
            b.setZ(Z_CROSS)
                .moveTo(0.12, 0.52)
                .lineTo(0.38, 0.52)
                .arc(0.38, 0.26, 0.26, 0.26, PI / 2, -PI / 2, 18)
                .lineTo(0.10, 0);
        },
    },
    C: {
        advance: 0.74,
        build: (b) => {
            b.arc(0.42, 0.50, 0.40, 0.50, 0.56, TAU - 0.56, 36, false);
        },
    },
    D: {
        advance: 0.72,
        build: (b) => {
            b.moveTo(0.04, 0)
                .lineTo(0.04, 1.0)
                .lineTo(0.28, 1.0)
                .arc(0.28, 0.50, 0.40, 0.50, PI / 2, -PI / 2, 28)
                .lineTo(0.11, 0);
        },
    },
    E: {
        advance: 0.60,
        build: (b) => {
            b.moveTo(0.56, 1.0).lineTo(0.04, 1.0).lineTo(0.04, 0).lineTo(0.58, 0);
            b.setZ(Z_CROSS).moveTo(0.12, 0.52).lineTo(0.50, 0.52);
        },
    },
    F: {
        advance: 0.56,
        build: (b) => {
            b.moveTo(0.04, 0).lineTo(0.04, 1.0).lineTo(0.54, 1.0);
            b.setZ(Z_CROSS).moveTo(0.12, 0.52).lineTo(0.46, 0.52);
        },
    },
    G: {
        advance: 0.84,
        build: (b) => {
            b.arc(0.45, 0.50, 0.43, 0.50, 0.62, TAU - 0.04, 42, false)
                .lineTo(0.40, 0.48);
        },
    },
    H: {
        advance: 0.70,
        build: (b) => {
            b.moveTo(0.04, 0).lineTo(0.04, 1.0);
            b.moveTo(0.66, 0).lineTo(0.66, 1.0);
            b.setZ(Z_CROSS).moveTo(0.11, 0.52).lineTo(0.59, 0.52);
        },
    },
    I: {
        advance: 0.24,
        build: (b) => {
            b.moveTo(0.12, 0).lineTo(0.12, 1.0);
        },
    },
    J: {
        advance: 0.54,
        build: (b) => {
            b.moveTo(0.46, 1.0)
                .lineTo(0.46, 0.24)
                .arc(0.24, 0.24, 0.22, 0.24, 0, -PI + 0.12, 20);
        },
    },
    K: {
        advance: 0.66,
        build: (b) => {
            b.moveTo(0.04, 0).lineTo(0.04, 1.0);
            b.setZ(Z_CROSS).moveTo(0.60, 1.0).lineTo(0.12, 0.48).lineTo(0.62, 0);
        },
    },
    L: {
        advance: 0.56,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.04, 0).lineTo(0.54, 0);
        },
    },
    M: {
        advance: 0.88,
        build: (b) => {
            b.moveTo(0.04, 0)
                .lineTo(0.04, 1.0)
                .lineTo(0.44, 0.22)
                .lineTo(0.84, 1.0)
                .lineTo(0.84, 0);
        },
    },
    N: {
        advance: 0.72,
        build: (b) => {
            b.moveTo(0.04, 0).lineTo(0.04, 1.0).lineTo(0.68, 0).lineTo(0.68, 1.0);
        },
    },
    O: {
        advance: 0.86,
        build: (b) => {
            b.arc(0.43, 0.50, 0.41, 0.50, -PI / 2, 1.5 * PI, 44, false).closePath();
        },
    },
    P: {
        advance: 0.64,
        build: (b) => {
            b.moveTo(0.04, 0)
                .lineTo(0.04, 1.0)
                .lineTo(0.34, 1.0)
                .arc(0.34, 0.73, 0.27, 0.27, PI / 2, -PI / 2, 24)
                .lineTo(0.11, 0.46);
        },
    },
    Q: {
        advance: 0.86,
        build: (b) => {
            b.arc(0.43, 0.50, 0.41, 0.50, -PI / 2, 1.5 * PI, 44, false).closePath();
            b.setZ(Z_CROSS).moveTo(0.52, 0.26).lineTo(0.84, -0.06);
        },
    },
    R: {
        advance: 0.66,
        build: (b) => {
            b.moveTo(0.04, 0)
                .lineTo(0.04, 1.0)
                .lineTo(0.34, 1.0)
                .arc(0.34, 0.74, 0.26, 0.26, PI / 2, -PI / 2, 22)
                .lineTo(0.11, 0.48);
            b.setZ(Z_CROSS).moveTo(0.36, 0.46).lineTo(0.62, 0);
        },
    },
    S: {
        advance: 0.62,
        build: (b) => {
            b.arc(0.31, 0.76, 0.25, 0.24, 0.42, 1.5 * PI, 24, false)
                .arc(0.31, 0.26, 0.27, 0.26, PI / 2, -PI + 0.38, 24, true);
        },
    },
    T: {
        advance: 0.68,
        build: (b) => {
            b.moveTo(0.02, 1.0).lineTo(0.66, 1.0);
            b.setZ(Z_CROSS).moveTo(0.34, 0.93).lineTo(0.34, 0);
        },
    },
    U: {
        advance: 0.72,
        build: (b) => {
            b.moveTo(0.04, 1.0)
                .lineTo(0.04, 0.34)
                .arc(0.36, 0.34, 0.32, 0.34, PI, TAU, 26)
                .lineTo(0.68, 1.0);
        },
    },
    V: {
        advance: 0.70,
        build: (b) => {
            b.moveTo(0.02, 1.0).lineTo(0.35, 0).lineTo(0.68, 1.0);
        },
    },
    W: {
        advance: 1.02,
        build: (b) => {
            b.moveTo(0.02, 1.0)
                .lineTo(0.26, 0)
                .lineTo(0.51, 0.72)
                .lineTo(0.76, 0)
                .lineTo(1.0, 1.0);
        },
    },
    X: {
        advance: 0.68,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.64, 0);
            b.setZ(Z_CROSS).moveTo(0.64, 1.0).lineTo(0.04, 0);
        },
    },
    Y: {
        advance: 0.68,
        build: (b) => {
            b.moveTo(0.02, 1.0).lineTo(0.34, 0.48).lineTo(0.66, 1.0);
            b.setZ(Z_CROSS).moveTo(0.34, 0.42).lineTo(0.34, 0);
        },
    },
    Z: {
        advance: 0.64,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.60, 1.0).lineTo(0.04, 0).lineTo(0.60, 0);
        },
    },
    a: {
        advance: 0.66,
        build: (b) => {
            b.arc(0.31, 0.34, 0.29, 0.34, 0.25, TAU - 0.25, 34, false);
            b.setZ(Z_CROSS).moveTo(0.60, 0.68).lineTo(0.60, 0);
        },
    },
    b: {
        advance: 0.66,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.04, 0);
            b.setZ(Z_CROSS).arc(0.35, 0.34, 0.29, 0.34, PI - 0.32, -PI + 0.32, 34, false);
        },
    },
    c: {
        advance: 0.58,
        build: (b) => {
            b.arc(0.33, 0.34, 0.30, 0.34, 0.62, TAU - 0.62, 30, false);
        },
    },
    d: {
        advance: 0.66,
        build: (b) => {
            b.arc(0.31, 0.34, 0.29, 0.34, 0.32, TAU - 0.32, 34, false);
            b.setZ(Z_CROSS).moveTo(0.60, 1.0).lineTo(0.60, 0);
        },
    },
    e: {
        advance: 0.68,
        build: (b) => {
            b.moveTo(0.08, 0.36)
                .lineTo(0.64, 0.36)
                .arc(0.34, 0.34, 0.32, 0.34, 0.08, TAU - 0.62, 38, true);
        },
    },
    f: {
        advance: 0.42,
        build: (b) => {
            b.moveTo(0.16, 0)
                .lineTo(0.16, 0.80)
                .arc(0.34, 0.80, 0.18, 0.20, PI, 0.35, 16);
            b.setZ(Z_CROSS).moveTo(0.02, 0.64).lineTo(0.36, 0.64);
        },
    },
    g: {
        advance: 0.66,
        build: (b) => {
            b.arc(0.31, 0.34, 0.29, 0.34, 0.25, TAU - 0.25, 34, false);
            b.setZ(Z_CROSS)
                .moveTo(0.60, 0.68)
                .lineTo(0.60, -0.02)
                .arc(0.32, -0.02, 0.28, 0.28, 0, -PI + 0.35, 22);
        },
    },
    h: {
        advance: 0.60,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.04, 0);
            b.setZ(Z_CROSS)
                .moveTo(0.10, 0.46)
                .arc(0.31, 0.44, 0.24, 0.24, PI - 0.15, 0, 20)
                .lineTo(0.55, 0);
        },
    },
    i: {
        advance: 0.22,
        build: (b) => {
            b.moveTo(0.11, 0).lineTo(0.11, 0.66);
            b.moveTo(0.11, 0.86).lineTo(0.11, 0.96);
        },
    },
    j: {
        advance: 0.28,
        build: (b) => {
            b.moveTo(0.20, 0.66)
                .lineTo(0.20, -0.06)
                .arc(0.02, -0.06, 0.18, 0.22, 0, -PI * 0.68, 16);
            b.moveTo(0.20, 0.86).lineTo(0.20, 0.96);
        },
    },
    k: {
        advance: 0.56,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.04, 0);
            b.setZ(Z_CROSS).moveTo(0.50, 0.66).lineTo(0.11, 0.32).lineTo(0.52, 0);
        },
    },
    l: {
        advance: 0.22,
        build: (b) => {
            b.moveTo(0.11, 1.0).lineTo(0.11, 0);
        },
    },
    m: {
        advance: 0.98,
        build: (b) => {
            b.moveTo(0.04, 0).lineTo(0.04, 0.66);
            b.setZ(Z_CROSS * 0.4)
                .moveTo(0.09, 0.48)
                .arc(0.28, 0.44, 0.21, 0.24, PI - 0.20, 0, 20)
                .lineTo(0.49, 0);
            b.setZ(Z_CROSS * 0.8)
                .moveTo(0.54, 0.48)
                .arc(0.73, 0.44, 0.21, 0.24, PI - 0.20, 0, 20)
                .lineTo(0.94, 0);
        },
    },
    n: {
        advance: 0.62,
        build: (b) => {
            b.moveTo(0.04, 0)
                .lineTo(0.04, 0.66);
            b.setZ(Z_CROSS * 0.5)
                .moveTo(0.09, 0.47)
                .arc(0.32, 0.44, 0.25, 0.24, PI - 0.22, 0, 22)
                .lineTo(0.57, 0);
        },
    },
    o: {
        advance: 0.72,
        build: (b) => {
            b.arc(0.36, 0.34, 0.33, 0.34, -PI / 2, 1.5 * PI, 38, false).closePath();
        },
    },
    p: {
        advance: 0.66,
        build: (b) => {
            b.moveTo(0.04, 0.68).lineTo(0.04, -0.32);
            b.setZ(Z_CROSS).arc(0.35, 0.34, 0.29, 0.34, PI - 0.32, -PI + 0.32, 34, false);
        },
    },
    q: {
        advance: 0.66,
        build: (b) => {
            b.arc(0.31, 0.34, 0.29, 0.34, 0.32, TAU - 0.32, 34, false);
            b.setZ(Z_CROSS).moveTo(0.60, 0.68).lineTo(0.60, -0.32);
        },
    },
    r: {
        advance: 0.40,
        build: (b) => {
            b.moveTo(0.06, 0).lineTo(0.06, 0.66);
            b.setZ(Z_CROSS * 0.5)
                .moveTo(0.11, 0.48)
                .arc(0.28, 0.46, 0.18, 0.22, PI - 0.22, 0.55, 14);
        },
    },
    s: {
        advance: 0.54,
        build: (b) => {
            b.arc(0.27, 0.52, 0.21, 0.16, 0.42, 1.5 * PI, 20, false)
                .arc(0.27, 0.18, 0.23, 0.18, PI / 2, -PI + 0.40, 20, true);
        },
    },
    t: {
        advance: 0.42,
        build: (b) => {
            b.moveTo(0.18, 0.94)
                .lineTo(0.18, 0.18)
                .arc(0.34, 0.18, 0.16, 0.18, PI, 1.42 * PI, 14);
            b.setZ(Z_CROSS).moveTo(0.02, 0.64).lineTo(0.36, 0.64);
        },
    },
    u: {
        advance: 0.60,
        build: (b) => {
            b.moveTo(0.04, 0.66)
                .lineTo(0.04, 0.24)
                .arc(0.28, 0.24, 0.24, 0.24, PI, TAU - 0.15, 22);
            b.setZ(Z_CROSS * 0.5).moveTo(0.55, 0.66).lineTo(0.55, 0);
        },
    },
    v: {
        advance: 0.58,
        build: (b) => {
            b.moveTo(0.02, 0.66).lineTo(0.29, 0).lineTo(0.56, 0.66);
        },
    },
    w: {
        advance: 0.86,
        build: (b) => {
            b.moveTo(0.02, 0.66)
                .lineTo(0.22, 0)
                .lineTo(0.43, 0.52)
                .lineTo(0.64, 0)
                .lineTo(0.84, 0.66);
        },
    },
    x: {
        advance: 0.56,
        build: (b) => {
            b.moveTo(0.04, 0.66).lineTo(0.52, 0);
            b.setZ(Z_CROSS).moveTo(0.52, 0.66).lineTo(0.04, 0);
        },
    },
    y: {
        advance: 0.58,
        build: (b) => {
            b.moveTo(0.02, 0.66).lineTo(0.29, 0.04);
            b.setZ(Z_CROSS).moveTo(0.56, 0.66).lineTo(0.14, -0.30);
        },
    },
    z: {
        advance: 0.54,
        build: (b) => {
            b.moveTo(0.04, 0.66).lineTo(0.50, 0.66).lineTo(0.04, 0).lineTo(0.50, 0);
        },
    },
    '0': {
        advance: 0.72,
        build: (b) => {
            b.arc(0.36, 0.50, 0.32, 0.50, -PI / 2, 1.5 * PI, 40, false).closePath();
        },
    },
    '1': {
        advance: 0.42,
        build: (b) => {
            b.moveTo(0.06, 0.80).lineTo(0.26, 1.0).lineTo(0.26, 0);
        },
    },
    '2': {
        advance: 0.64,
        build: (b) => {
            b.arc(0.31, 0.74, 0.26, 0.26, PI - 0.18, -0.35, 22, false)
                .lineTo(0.04, 0)
                .lineTo(0.60, 0);
        },
    },
    '3': {
        advance: 0.62,
        build: (b) => {
            b.arc(0.29, 0.76, 0.24, 0.24, PI - 0.35, -PI / 2, 22, false)
                .arc(0.29, 0.26, 0.27, 0.26, PI / 2, -PI + 0.35, 24, true);
        },
    },
    '4': {
        advance: 0.72,
        build: (b) => {
            b.moveTo(0.46, 0.98).lineTo(0.04, 0.30).lineTo(0.68, 0.30);
            b.setZ(Z_CROSS).moveTo(0.48, 1.0).lineTo(0.48, 0);
        },
    },
    '5': {
        advance: 0.62,
        build: (b) => {
            b.moveTo(0.54, 1.0)
                .lineTo(0.08, 1.0)
                .lineTo(0.06, 0.54)
                .arc(0.30, 0.30, 0.28, 0.30, 2.25, -PI + 0.38, 28, true);
        },
    },
    '6': {
        advance: 0.66,
        build: (b) => {
            b.moveTo(0.44, 1.0)
                .quadTo(0.06, 0.72, 0.05, 0.32, 18)
                .arc(0.33, 0.30, 0.29, 0.30, PI, -PI + 0.15, 32, true);
        },
    },
    '7': {
        advance: 0.62,
        build: (b) => {
            b.moveTo(0.04, 1.0).lineTo(0.58, 1.0).lineTo(0.20, 0);
        },
    },
    '8': {
        advance: 0.66,
        build: (b) => {
            b.arc(0.33, 0.76, 0.24, 0.24, -PI / 2, 1.5 * PI, 30, false).closePath();
            b.setZ(Z_CROSS * 0.5)
                .arc(0.33, 0.26, 0.28, 0.26, PI / 2, -1.5 * PI, 32, false)
                .closePath();
        },
    },
    '9': {
        advance: 0.66,
        build: (b) => {
            b.arc(0.33, 0.70, 0.29, 0.30, 0, TAU, 32, false)
                .quadTo(0.60, 0.28, 0.22, 0, 18);
        },
    },
    '!': {
        advance: 0.22,
        build: (b) => {
            b.moveTo(0.11, 1.0).lineTo(0.11, 0.28);
            b.moveTo(0.11, 0.08).lineTo(0.11, 0.0);
        },
    },
    '?': {
        advance: 0.56,
        build: (b) => {
            b.arc(0.28, 0.76, 0.23, 0.24, PI - 0.2, -PI / 2, 22, false)
                .lineTo(0.28, 0.30);
            b.moveTo(0.28, 0.08).lineTo(0.28, 0.0);
        },
    },
    '.': {
        advance: 0.22,
        build: (b) => {
            b.moveTo(0.11, 0.09).lineTo(0.11, 0.01);
        },
    },
    ',': {
        advance: 0.22,
        build: (b) => {
            b.moveTo(0.12, 0.08).lineTo(0.06, -0.14);
        },
    },
    ':': {
        advance: 0.22,
        build: (b) => {
            b.moveTo(0.11, 0.64).lineTo(0.11, 0.56);
            b.moveTo(0.11, 0.12).lineTo(0.11, 0.04);
        },
    },
    '-': {
        advance: 0.44,
        build: (b) => {
            b.moveTo(0.04, 0.44).lineTo(0.40, 0.44);
        },
    },
    '+': {
        advance: 0.58,
        build: (b) => {
            b.moveTo(0.04, 0.46).lineTo(0.54, 0.46);
            b.setZ(Z_CROSS).moveTo(0.29, 0.72).lineTo(0.29, 0.20);
        },
    },
    '=': {
        advance: 0.58,
        build: (b) => {
            b.moveTo(0.04, 0.58).lineTo(0.54, 0.58);
            b.moveTo(0.04, 0.34).lineTo(0.54, 0.34);
        },
    },
    '/': {
        advance: 0.46,
        build: (b) => {
            b.moveTo(0.42, 1.04).lineTo(0.04, -0.06);
        },
    },
    '(': {
        advance: 0.34,
        build: (b) => {
            b.moveTo(0.28, 1.04).quadTo(-0.04, 0.48, 0.28, -0.08, 20);
        },
    },
    ')': {
        advance: 0.34,
        build: (b) => {
            b.moveTo(0.06, 1.04).quadTo(0.38, 0.48, 0.06, -0.08, 20);
        },
    },
    '<': {
        advance: 0.54,
        build: (b) => {
            b.moveTo(0.48, 0.78).lineTo(0.06, 0.46).lineTo(0.48, 0.14);
        },
    },
    '>': {
        advance: 0.54,
        build: (b) => {
            b.moveTo(0.06, 0.78).lineTo(0.48, 0.46).lineTo(0.06, 0.14);
        },
    },
    '&': {
        advance: 0.74,
        build: (b) => {
            b.moveTo(0.68, 0.02)
                .lineTo(0.18, 0.64)
                .arc(0.32, 0.78, 0.18, 0.20, PI + 0.5, -0.5, 22)
                .quadTo(0.04, 0.42, 0.06, 0.24, 14)
                .arc(0.30, 0.24, 0.24, 0.24, PI, TAU - 0.15, 20);
        },
    },
    '#': {
        advance: 0.72,
        build: (b) => {
            b.moveTo(0.24, 0.96).lineTo(0.14, 0.04);
            b.moveTo(0.56, 0.96).lineTo(0.46, 0.04);
            b.setZ(Z_CROSS).moveTo(0.06, 0.66).lineTo(0.66, 0.66);
            b.setZ(Z_CROSS).moveTo(0.04, 0.34).lineTo(0.64, 0.34);
        },
    },
    '*': {
        advance: 0.56,
        build: (b) => {
            const cx = 0.28;
            const cy = 0.68;
            const r = 0.22;
            b.moveTo(cx, cy - r).lineTo(cx, cy + r);
            b.setZ(Z_CROSS).moveTo(cx - r * 0.86, cy - r * 0.5).lineTo(cx + r * 0.86, cy + r * 0.5);
            b.setZ(-Z_CROSS * 0.6).moveTo(cx - r * 0.86, cy + r * 0.5).lineTo(cx + r * 0.86, cy - r * 0.5);
        },
    },
    '✦': {
        advance: 1.18,
        build: (b) => {
            const cx = 0.56;
            const cy = 0.50;
            const r = 0.58;
            const c = 0.14;
            b.moveTo(cx, cy + r)
                .quadTo(cx + c, cy + c, cx + r, cy, 20)
                .quadTo(cx + c, cy - c, cx, cy - r, 20)
                .quadTo(cx - c, cy - c, cx - r, cy, 20)
                .quadTo(cx - c, cy + c, cx, cy + r, 20)
                .closePath();
        },
    },
};
export function layoutSingleLineText(text, size = 1.0, letterSpacing = 0.16) {
    const chars = [];
    let cursorX = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const glyphs = Array.from(text);
    glyphs.forEach((ch, idx) => {
        const def = SINGLE_LINE_GLYPHS[ch] ?? SINGLE_LINE_GLYPHS[ch.toUpperCase()];
        if (!def) {
            cursorX += 0.45 * size;
            return;
        }
        const builder = new StrokePathBuilder();
        def.build(builder);
        const rawPolylines = builder.build();
        const scaled = rawPolylines.map((pl) => ({
            closed: pl.closed,
            points: pl.points.map((p) => {
                const pt = new THREE.Vector3(cursorX + p.x * size, (p.y - 0.46) * size,  
                p.z * size);
                if (pt.x < minX)
                    minX = pt.x;
                if (pt.x > maxX)
                    maxX = pt.x;
                if (pt.y < minY)
                    minY = pt.y;
                if (pt.y > maxY)
                    maxY = pt.y;
                return pt;
            }),
        }));
        if (scaled.length > 0) {
            chars.push({
                char: ch,
                charIndex: idx,
                polylines: scaled,
            });
        }
        const isSpace = ch === ' ';
        const extraSpacing = idx < glyphs.length - 1 && !isSpace && glyphs[idx + 1] !== ' '
            ? letterSpacing * size
            : 0;
        cursorX += def.advance * size + extraSpacing;
    });
    if (!Number.isFinite(minX)) {
        minX = 0;
        maxX = 0;
        minY = 0;
        maxY = 0;
    }
    return {
        chars,
        totalWidth: cursorX,
        minX,
        maxX,
        minY,
        maxY,
    };
}
