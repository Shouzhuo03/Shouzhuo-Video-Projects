function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}
function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}
export function detHash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
}
export function detNoise1D(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return detHash(i) * (1 - u) + detHash(i + 1) * u;
}
function neonBallastIgnition(localT, seed) {
    if (localT <= 0)
        return 0;
    const p1Start = 0.0;
    const p1End = 0.055 + detHash(seed * 3.1) * 0.03;
    if (localT < p1End) {
        const f = smoothstep(p1Start, p1Start + 0.015, localT) * (1 - smoothstep(p1End - 0.015, p1End, localT));
        return 0.72 * f;
    }
    const gap1End = p1End + 0.04 + detHash(seed * 7.3) * 0.045;
    if (localT < gap1End)
        return 0.04;
    const hasDoubleBlink = detHash(seed * 11.7) > 0.35;
    let lockStart = gap1End;
    if (hasDoubleBlink) {
        const p2End = gap1End + 0.045 + detHash(seed * 5.9) * 0.025;
        if (localT < p2End) {
            return 0.88;
        }
        const gap2End = p2End + 0.032 + detHash(seed * 13.1) * 0.028;
        if (localT < gap2End)
            return 0.08;
        lockStart = gap2End;
    }
    const sinceLock = localT - lockStart;
    const rise = smoothstep(0, 0.045, sinceLock);
    const overshoot = Math.exp(-sinceLock * 9.0) * 0.22 * rise;
    return rise + overshoot;
}
function subtleLiveHum(time, seed) {
    const slow = (detNoise1D(time * 2.2 + seed * 17.3) - 0.5) * 0.032;
    const micro = (detNoise1D(time * 26.0 + seed * 41.7) - 0.5) * 0.014;
    return 1.0 + slow + micro;
}
function microVoltageDip(time, triggerTime, duration = 0.24) {
    const dt = time - triggerTime;
    if (dt < 0 || dt > duration)
        return 1.0;
    const u = dt / duration;
    const dip1 = Math.exp(-Math.pow((u - 0.28) / 0.12, 2)) * 0.72;
    const dip2 = Math.exp(-Math.pow((u - 0.68) / 0.09, 2)) * 0.52;
    return clamp(1.0 - dip1 - dip2, 0.12, 1.0);
}
export function createTimelineEvaluator(mode, options = {}) {
    const duration = options.duration ?? 6.0;
    switch (mode) {
        case 'steady':
            return (time, _segIdx, groupIdx) => ({
                power: subtleLiveHum(time, groupIdx + 1),
                drawProgress: 1,
            });
        case 'pulse':
            return (time, _segIdx, groupIdx, totalGroups) => {
                const phase = (groupIdx / Math.max(1, totalGroups)) * 0.9;
                const wave = 0.78 + 0.28 * (0.5 + 0.5 * Math.sin(time * 2.4 - phase));
                return {
                    power: wave * subtleLiveHum(time, groupIdx + 1),
                    drawProgress: 1,
                };
            };
        case 'stagger':
            return (time, _segIdx, groupIdx, totalGroups) => {
                const span = Math.min(1.8, totalGroups * 0.13);
                const tStart = 0.25 + (groupIdx / Math.max(1, totalGroups - 1)) * span;
                const p = neonBallastIgnition(time - tStart, groupIdx + 1.5);
                return {
                    power: p * subtleLiveHum(time, groupIdx + 1),
                    drawProgress: 1,
                };
            };
        case 'trace':
            return (time, _segIdx, groupIdx, totalGroups) => {
                const span = Math.min(1.6, totalGroups * 0.12);
                const tStart = 0.2 + (groupIdx / Math.max(1, totalGroups - 1)) * span;
                const segDur = 0.65;
                const prog = smoothstep(tStart, tStart + segDur, time);
                const igniteBoost = smoothstep(tStart, tStart + 0.08, time);
                return {
                    power: igniteBoost * subtleLiveHum(time, groupIdx + 1),
                    drawProgress: prog,
                };
            };
        case 'ignite':
            return (time, _segIdx, groupIdx, totalGroups) => {
                const orderJitter = detHash(groupIdx * 19.7 + 3.1) * 0.35;
                const baseOrder = (groupIdx / Math.max(1, totalGroups)) * 0.45;
                const tStart = 0.22 + baseOrder + orderJitter;
                let p = neonBallastIgnition(time - tStart, groupIdx + 2.3);
                if (time > tStart + 0.4) {
                    p *= subtleLiveHum(time, groupIdx + 1);
                }
                return {
                    power: p,
                    drawProgress: 1,
                };
            };
        case 'showcase':
        default:
            return (time, _segIdx, groupIdx, totalGroups) => {
                let tStart;
                if (groupIdx === 0) {
                    tStart = 0.30;
                }
                else {
                    const norm = (groupIdx - 1) / Math.max(1, totalGroups - 2);
                    tStart = 0.78 + norm * 0.92 + detHash(groupIdx * 9.3) * 0.08;
                }
                let p = neonBallastIgnition(time - tStart, groupIdx + 3.7);
                if (time > tStart + 0.45) {
                    p *= subtleLiveHum(time, groupIdx + 1);
                }
                const flickerTarget = Math.min(totalGroups - 1, Math.max(1, Math.floor(totalGroups * 0.62)));
                if (groupIdx === flickerTarget && duration >= 4.2) {
                    p *= microVoltageDip(time, 3.65, 0.24);
                }
                return {
                    power: p,
                    drawProgress: 1,
                };
            };
    }
}
export function evaluateCameraPose(mode, time, duration, baseDistance) {
    const u = duration > 0 ? clamp(time / duration, 0, 1) : 0;
    switch (mode) {
        case 'static':
            return { position: [0, 0, baseDistance], target: [0, 0, 0] };
        case 'pushIn': {
            const ease = smoothstep(0, 1, u);
            const z = baseDistance * (1.10 - 0.14 * ease);
            const x = Math.sin(u * Math.PI) * 0.18;
            const y = (0.5 - ease) * 0.12;
            return { position: [x, y, z], target: [0, 0, 0] };
        }
        case 'orbit': {
            const angle = Math.sin(u * Math.PI * 2 - Math.PI * 0.5) * 0.24;
            const elev = Math.sin(u * Math.PI * 2) * 0.08;
            return {
                position: [
                    Math.sin(angle) * baseDistance,
                    elev * baseDistance,
                    Math.cos(angle) * baseDistance,
                ],
                target: [0, 0, 0],
            };
        }
        case 'drift':
        default: {
            const angle = Math.sin(time * 0.42) * 0.055;
            const y = Math.cos(time * 0.31) * 0.06;
            const z = baseDistance * (1.0 - 0.03 * Math.sin(u * Math.PI));
            return {
                position: [Math.sin(angle) * z, y, Math.cos(angle) * z],
                target: [0, 0, 0],
            };
        }
    }
}
