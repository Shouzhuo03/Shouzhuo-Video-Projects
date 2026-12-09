import * as THREE from 'three';
export class StrokePathBuilder {
    strokes = [];
    current = [];
    currentZ = 0;
    startPt = new THREE.Vector3();
    cursor = new THREE.Vector3();
    setZ(z) {
        this.currentZ = z;
        return this;
    }
    moveTo(x, y, z = this.currentZ) {
        this.flush(false);
        this.currentZ = z;
        const p = new THREE.Vector3(x, y, z);
        this.current = [p];
        this.startPt.copy(p);
        this.cursor.copy(p);
        return this;
    }
    lineTo(x, y, z = this.currentZ) {
        this.currentZ = z;
        const p = new THREE.Vector3(x, y, z);
        if (this.current.length === 0) {
            this.current.push(p.clone());
            this.startPt.copy(p);
        }
        else if (this.cursor.distanceTo(p) > 1e-5) {
            this.current.push(p);
        }
        this.cursor.copy(p);
        return this;
    }
    quadTo(cx, cy, x, y, segments = 18, z = this.currentZ) {
        const p0 = this.cursor.clone();
        const p1 = new THREE.Vector3(cx, cy, (p0.z + z) * 0.5);
        const p2 = new THREE.Vector3(x, y, z);
        for (let i = 1; i <= segments; i++) {
            const t = i / segments;
            const it = 1 - t;
            const pt = new THREE.Vector3(it * it * p0.x + 2 * it * t * p1.x + t * t * p2.x, it * it * p0.y + 2 * it * t * p1.y + t * t * p2.y, it * it * p0.z + 2 * it * t * p1.z + t * t * p2.z);
            this.current.push(pt);
        }
        this.currentZ = z;
        this.cursor.copy(p2);
        return this;
    }
    cubicTo(c1x, c1y, c2x, c2y, x, y, segments = 24, z = this.currentZ) {
        const p0 = this.cursor.clone();
        const p1 = new THREE.Vector3(c1x, c1y, THREE.MathUtils.lerp(p0.z, z, 0.33));
        const p2 = new THREE.Vector3(c2x, c2y, THREE.MathUtils.lerp(p0.z, z, 0.67));
        const p3 = new THREE.Vector3(x, y, z);
        for (let i = 1; i <= segments; i++) {
            const t = i / segments;
            const it = 1 - t;
            const b0 = it * it * it;
            const b1 = 3 * it * it * t;
            const b2 = 3 * it * t * t;
            const b3 = t * t * t;
            this.current.push(new THREE.Vector3(b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x, b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y, b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z));
        }
        this.currentZ = z;
        this.cursor.copy(p3);
        return this;
    }
    arc(cx, cy, rx, ry, startAngle, endAngle, segments = 28, connect = true, zStart = this.currentZ, zEnd = this.currentZ) {
        const steps = Math.max(4, Math.round((Math.abs(endAngle - startAngle) / (Math.PI * 2)) * segments * 2));
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const a = THREE.MathUtils.lerp(startAngle, endAngle, t);
            const x = cx + Math.cos(a) * rx;
            const y = cy + Math.sin(a) * ry;
            const z = THREE.MathUtils.lerp(zStart, zEnd, t);
            if (i === 0) {
                if (!connect || this.current.length === 0) {
                    this.moveTo(x, y, z);
                }
                else {
                    this.lineTo(x, y, z);
                }
            }
            else {
                this.lineTo(x, y, z);
            }
        }
        this.currentZ = zEnd;
        return this;
    }
    closePath() {
        this.flush(true);
        return this;
    }
    flush(closed) {
        if (this.current.length >= 2) {
            const cleaned = deduplicatePoints(this.current, 1e-4);
            if (cleaned.length >= 2) {
                if (closed && cleaned[0].distanceTo(cleaned[cleaned.length - 1]) < 1e-3 && cleaned.length > 2) {
                    cleaned.pop();
                }
                this.strokes.push({ points: cleaned, closed });
            }
        }
        this.current = [];
    }
    build() {
        this.flush(false);
        return this.strokes;
    }
}
export function deduplicatePoints(pts, eps = 1e-4) {
    if (pts.length === 0)
        return [];
    const out = [pts[0].clone()];
    for (let i = 1; i < pts.length; i++) {
        if (pts[i].distanceTo(out[out.length - 1]) > eps) {
            out.push(pts[i].clone());
        }
    }
    return out;
}
export function filletPolyline(points, closed, filletRadius, arcSubdivisions = 6) {
    if (filletRadius <= 1e-4 || points.length < 3) {
        return points.map((p) => p.clone());
    }
    const n = points.length;
    const out = [];
    const getPt = (idx) => points[((idx % n) + n) % n];
    for (let i = 0; i < n; i++) {
        if (!closed && (i === 0 || i === n - 1)) {
            out.push(points[i].clone());
            continue;
        }
        const prev = getPt(i - 1);
        const curr = getPt(i);
        const next = getPt(i + 1);
        const vIn = new THREE.Vector3().subVectors(curr, prev);
        const vOut = new THREE.Vector3().subVectors(next, curr);
        const lenIn = vIn.length();
        const lenOut = vOut.length();
        if (lenIn < 1e-5 || lenOut < 1e-5) {
            out.push(curr.clone());
            continue;
        }
        const dIn = vIn.clone().divideScalar(lenIn);
        const dOut = vOut.clone().divideScalar(lenOut);
        const dot = THREE.MathUtils.clamp(dIn.dot(dOut), -1, 1);
        if (dot > 0.92) {
            out.push(curr.clone());
            continue;
        }
        const cut = Math.min(filletRadius, lenIn * 0.4, lenOut * 0.4);
        const pStart = curr.clone().addScaledVector(dIn, -cut);
        const pEnd = curr.clone().addScaledVector(dOut, cut);
        for (let s = 0; s <= arcSubdivisions; s++) {
            const t = s / arcSubdivisions;
            const it = 1 - t;
            out.push(new THREE.Vector3(it * it * pStart.x + 2 * it * t * curr.x + t * t * pEnd.x, it * it * pStart.y + 2 * it * t * curr.y + t * t * pEnd.y, it * it * pStart.z + 2 * it * t * curr.z + t * t * pEnd.z));
        }
    }
    return deduplicatePoints(out, 1e-4);
}
export function computePolylineLength(points, closed) {
    let len = 0;
    for (let i = 1; i < points.length; i++) {
        len += points[i].distanceTo(points[i - 1]);
    }
    if (closed && points.length > 2) {
        len += points[0].distanceTo(points[points.length - 1]);
    }
    return len;
}
export function resamplePolyline(points, closed, targetSegmentLength) {
    const src = closed ? [...points, points[0].clone()] : points;
    if (src.length < 2)
        return points.map((p) => p.clone());
    const cumLen = [0];
    for (let i = 1; i < src.length; i++) {
        cumLen.push(cumLen[i - 1] + src[i].distanceTo(src[i - 1]));
    }
    const totalLen = cumLen[cumLen.length - 1];
    if (totalLen < 1e-5)
        return points.map((p) => p.clone());
    const count = Math.max(6, Math.ceil(totalLen / targetSegmentLength));
    const out = [];
    let segIdx = 0;
    const maxStep = closed ? count - 1 : count;
    for (let i = 0; i <= maxStep; i++) {
        const dist = (i / count) * totalLen;
        while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < dist) {
            segIdx++;
        }
        const segStart = cumLen[segIdx];
        const segEnd = cumLen[segIdx + 1];
        const frac = segEnd > segStart ? (dist - segStart) / (segEnd - segStart) : 0;
        out.push(new THREE.Vector3().lerpVectors(src[segIdx], src[segIdx + 1], frac));
    }
    return out;
}
export function addEndBendBacks(points, bendDepth, bendSubdivisions = 7) {
    if (points.length < 2 || bendDepth <= 1e-4) {
        const startDir = new THREE.Vector3().subVectors(points[0], points[1]).normalize();
        const endDir = new THREE.Vector3().subVectors(points[points.length - 1], points[points.length - 2]).normalize();
        return {
            points: points.map((p) => p.clone()),
            startCapPos: points[0].clone(),
            startCapDir: startDir,
            endCapPos: points[points.length - 1].clone(),
            endCapDir: endDir,
        };
    }
    const r = bendDepth * 0.58;
    const backZ = new THREE.Vector3(0, 0, -1);
    const p0 = points[0];
    const tStart = new THREE.Vector3().subVectors(p0, points[1]).normalize();
    const startArc = [];
    for (let i = bendSubdivisions; i >= 1; i--) {
        const theta = (i / bendSubdivisions) * (Math.PI * 0.5);
        const pt = p0
            .clone()
            .addScaledVector(tStart, Math.sin(theta) * r * 0.45)
            .addScaledVector(backZ, (1 - Math.cos(theta)) * r + (i === bendSubdivisions ? bendDepth * 0.32 : 0));
        startArc.push(pt);
    }
    const startTail = startArc[0].clone().addScaledVector(backZ, bendDepth * 0.25);
    startArc.unshift(startTail);
    const pEnd = points[points.length - 1];
    const tEnd = new THREE.Vector3().subVectors(pEnd, points[points.length - 2]).normalize();
    const endArc = [];
    for (let i = 1; i <= bendSubdivisions; i++) {
        const theta = (i / bendSubdivisions) * (Math.PI * 0.5);
        const pt = pEnd
            .clone()
            .addScaledVector(tEnd, Math.sin(theta) * r * 0.45)
            .addScaledVector(backZ, (1 - Math.cos(theta)) * r + (i === bendSubdivisions ? bendDepth * 0.32 : 0));
        endArc.push(pt);
    }
    const endTail = endArc[endArc.length - 1].clone().addScaledVector(backZ, bendDepth * 0.25);
    endArc.push(endTail);
    const combined = [...startArc, ...points.map((p) => p.clone()), ...endArc];
    return {
        points: combined,
        startCapPos: startTail.clone(),
        startCapDir: backZ.clone(),
        endCapPos: endTail.clone(),
        endCapDir: backZ.clone(),
    };
}
export function buildParallelTransportTube(points, radius, radialSegments, closed, addEndCaps = true) {
    const n = points.length;
    if (n < 2) {
        return new THREE.BufferGeometry();
    }
    const tangents = [];
    for (let i = 0; i < n; i++) {
        let t;
        if (closed) {
            const prev = points[(i - 1 + n) % n];
            const next = points[(i + 1) % n];
            t = new THREE.Vector3().subVectors(next, prev);
        }
        else if (i === 0) {
            t = new THREE.Vector3().subVectors(points[1], points[0]);
        }
        else if (i === n - 1) {
            t = new THREE.Vector3().subVectors(points[n - 1], points[n - 2]);
        }
        else {
            t = new THREE.Vector3().subVectors(points[i + 1], points[i - 1]);
        }
        if (t.lengthSq() < 1e-10) {
            t.set(1, 0, 0);
        }
        else {
            t.normalize();
        }
        tangents.push(t);
    }
    const normals = [];
    const binormals = [];
    const firstRef = Math.abs(tangents[0].z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const n0 = new THREE.Vector3().crossVectors(tangents[0], firstRef).normalize();
    const b0 = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();
    normals.push(n0);
    binormals.push(b0);
    const axis = new THREE.Vector3();
    const q = new THREE.Quaternion();
    for (let i = 1; i < n; i++) {
        const prevT = tangents[i - 1];
        const currT = tangents[i];
        const prevN = normals[i - 1].clone();
        axis.crossVectors(prevT, currT);
        const sinA = axis.length();
        if (sinA > 1e-6) {
            axis.divideScalar(sinA);
            const angle = Math.acos(THREE.MathUtils.clamp(prevT.dot(currT), -1, 1));
            q.setFromAxisAngle(axis, angle);
            prevN.applyQuaternion(q);
        }
        prevN.addScaledVector(currT, -prevN.dot(currT)).normalize();
        const currB = new THREE.Vector3().crossVectors(currT, prevN).normalize();
        normals.push(prevN);
        binormals.push(currB);
    }
    if (closed && n > 2) {
        const transportedLastN = normals[n - 1].clone();
        axis.crossVectors(tangents[n - 1], tangents[0]);
        const sinA = axis.length();
        if (sinA > 1e-6) {
            axis.divideScalar(sinA);
            const angle = Math.acos(THREE.MathUtils.clamp(tangents[n - 1].dot(tangents[0]), -1, 1));
            q.setFromAxisAngle(axis, angle);
            transportedLastN.applyQuaternion(q);
        }
        transportedLastN.addScaledVector(tangents[0], -transportedLastN.dot(tangents[0])).normalize();
        const angleDiff = Math.acos(THREE.MathUtils.clamp(transportedLastN.dot(normals[0]), -1, 1));
        if (angleDiff > 1e-4) {
            const sign = new THREE.Vector3().crossVectors(transportedLastN, normals[0]).dot(tangents[0]) < 0 ? -1 : 1;
            const totalTwist = angleDiff * sign;
            for (let i = 1; i < n; i++) {
                const frac = i / n;
                q.setFromAxisAngle(tangents[i], totalTwist * frac);
                normals[i].applyQuaternion(q).normalize();
                binormals[i].crossVectors(tangents[i], normals[i]).normalize();
            }
        }
    }
    const arcU = [0];
    let totalLen = 0;
    for (let i = 1; i < n; i++) {
        totalLen += points[i].distanceTo(points[i - 1]);
        arcU.push(totalLen);
    }
    if (closed) {
        totalLen += points[0].distanceTo(points[n - 1]);
    }
    const invLen = totalLen > 1e-6 ? 1 / totalLen : 1;
    const ringCount = closed ? n + 1 : n;
    const positions = [];
    const vNormals = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i < ringCount; i++) {
        const idx = i % n;
        const center = points[idx];
        const N = normals[idx];
        const B = binormals[idx];
        const u = i === n ? 1.0 : arcU[idx] * invLen;
        for (let j = 0; j <= radialSegments; j++) {
            const v = j / radialSegments;
            const phi = v * Math.PI * 2;
            const cosP = Math.cos(phi);
            const sinP = Math.sin(phi);
            const nx = cosP * N.x + sinP * B.x;
            const ny = cosP * N.y + sinP * B.y;
            const nz = cosP * N.z + sinP * B.z;
            positions.push(center.x + radius * nx, center.y + radius * ny, center.z + radius * nz);
            vNormals.push(nx, ny, nz);
            uvs.push(u, v);
        }
    }
    const stride = radialSegments + 1;
    for (let i = 0; i < ringCount - 1; i++) {
        for (let j = 0; j < radialSegments; j++) {
            const a = i * stride + j;
            const b = (i + 1) * stride + j;
            const c = (i + 1) * stride + (j + 1);
            const d = i * stride + (j + 1);
            indices.push(a, b, d);
            indices.push(b, c, d);
        }
    }
    if (!closed && addEndCaps) {
        const capRings = 4;
        const addCap = (endIdx, dirSign, uVal) => {
            const center = points[endIdx];
            const T = tangents[endIdx].clone().multiplyScalar(dirSign);
            const N = normals[endIdx];
            const B = binormals[endIdx];
            const baseVertex = positions.length / 3;
            for (let r = 0; r <= capRings; r++) {
                const elev = (r / capRings) * (Math.PI * 0.5);
                const cosE = Math.cos(elev);
                const sinE = Math.sin(elev);
                for (let j = 0; j <= radialSegments; j++) {
                    const v = j / radialSegments;
                    const phi = v * Math.PI * 2;
                    const cosP = Math.cos(phi);
                    const sinP = Math.sin(phi);
                    const nx = cosE * (cosP * N.x + sinP * B.x) + sinE * T.x;
                    const ny = cosE * (cosP * N.y + sinP * B.y) + sinE * T.y;
                    const nz = cosE * (cosP * N.z + sinP * B.z) + sinE * T.z;
                    positions.push(center.x + radius * nx, center.y + radius * ny, center.z + radius * nz);
                    vNormals.push(nx, ny, nz);
                    uvs.push(uVal, v);
                }
            }
            for (let r = 0; r < capRings; r++) {
                for (let j = 0; j < radialSegments; j++) {
                    const a = baseVertex + r * stride + j;
                    const b = baseVertex + (r + 1) * stride + j;
                    const c = baseVertex + (r + 1) * stride + (j + 1);
                    const d = baseVertex + r * stride + (j + 1);
                    if (dirSign > 0) {
                        indices.push(a, b, d, b, c, d);
                    }
                    else {
                        indices.push(a, d, b, b, d, c);
                    }
                }
            }
        };
        addCap(0, -1, 0.0);
        addCap(n - 1, 1, 1.0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(vNormals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
}
