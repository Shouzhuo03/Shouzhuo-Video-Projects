import * as THREE from 'three';
import { addEndBendBacks, buildParallelTransportTube, computePolylineLength, filletPolyline, resamplePolyline, } from './paths/geometry.js';
import { createNeonCoreMaterial } from './materials/neonCoreShader.js';
import { createNeonGlassMaterial } from './materials/neonGlassShader.js';
import { resolveColorPreset } from './presets.js';
const DEFAULT_TUBE_OPTIONS = {
    radius: 0.064,
    coreRadiusRatio: 0.44,
    tubularDensity: 46,
    radialSegments: 20,
    endBendBack: true,
    endBendDepth: 0.20,
    electrodeCaps: true,
    cornerFillet: 0.055,
    electrodeDimLength: 0.065,
};
let sharedElectrodeMaterial = null;
function getElectrodeMaterial() {
    if (!sharedElectrodeMaterial) {
        sharedElectrodeMaterial = new THREE.MeshStandardMaterial({
            color: new THREE.Color(0x090808),
            roughness: 0.58,
            metalness: 0.18,
        });
    }
    return sharedElectrodeMaterial;
}
export class NeonTubeSegment {
    group;
    coreMesh;
    glassMesh;
    coreMaterial;
    glassMaterial;
    groupIndex;
    tag;
    preset;
    capMeshes = [];
    geometries = [];
    constructor(stroke, defaultPreset, options = {}, seed = 0) {
        const opts = { ...DEFAULT_TUBE_OPTIONS, ...options };
        const radius = stroke.radius ?? opts.radius;
        const coreRadius = radius * opts.coreRadiusRatio;
        const closed = !!stroke.closed;
        this.preset = stroke.color ? resolveColorPreset({ ...defaultPreset, ...stroke.color }) : defaultPreset;
        this.groupIndex = stroke.groupIndex ?? 0;
        this.tag = stroke.tag;
        this.group = new THREE.Group();
        this.group.name = stroke.tag ? `neon-segment-${stroke.tag}` : `neon-segment-${this.groupIndex}`;
        let pts = filletPolyline(stroke.points, closed, opts.cornerFillet, 6);
        const approxLen = computePolylineLength(pts, closed);
        const stepLen = Math.max(0.012, 1 / opts.tubularDensity);
        pts = resamplePolyline(pts, closed, Math.min(stepLen, Math.max(approxLen / 20, 0.012)));
        let capPositions = [];
        if (!closed && opts.endBendBack && approxLen > radius * 2.2) {
            const bent = addEndBendBacks(pts, opts.endBendDepth, 7);
            pts = resamplePolyline(bent.points, false, stepLen);
            capPositions = [
                { pos: bent.startCapPos, dir: bent.startCapDir },
                { pos: bent.endCapPos, dir: bent.endCapDir },
            ];
        }
        else if (!closed) {
            const startDir = new THREE.Vector3().subVectors(pts[0], pts[1]).normalize();
            const endDir = new THREE.Vector3().subVectors(pts[pts.length - 1], pts[pts.length - 2]).normalize();
            capPositions = [
                { pos: pts[0].clone(), dir: startDir },
                { pos: pts[pts.length - 1].clone(), dir: endDir },
            ];
        }
        const coreGeo = buildParallelTransportTube(pts, coreRadius, opts.radialSegments, closed, true);
        const glassGeo = buildParallelTransportTube(pts, radius, opts.radialSegments, closed, true);
        this.geometries.push(coreGeo, glassGeo);
        const electrodeDim = !closed && opts.endBendBack ? opts.electrodeDimLength : 0.0;
        this.coreMaterial = createNeonCoreMaterial(this.preset, closed, electrodeDim, seed);
        this.glassMaterial = createNeonGlassMaterial(this.preset, closed, electrodeDim);
        this.coreMesh = new THREE.Mesh(coreGeo, this.coreMaterial);
        this.coreMesh.renderOrder = 1;
        this.glassMesh = new THREE.Mesh(glassGeo, this.glassMaterial);
        this.glassMesh.renderOrder = 2;
        this.group.add(this.coreMesh);
        this.group.add(this.glassMesh);
        if (!closed && opts.electrodeCaps && capPositions.length > 0) {
            const capLen = radius * 1.65;
            const capGeo = new THREE.CylinderGeometry(radius * 1.12, radius * 1.18, capLen, 14);
            this.geometries.push(capGeo);
            const up = new THREE.Vector3(0, 1, 0);
            for (const cap of capPositions) {
                const mesh = new THREE.Mesh(capGeo, getElectrodeMaterial());
                mesh.position.copy(cap.pos).addScaledVector(cap.dir, capLen * 0.25);
                mesh.quaternion.setFromUnitVectors(up, cap.dir.clone().normalize());
                mesh.renderOrder = 1;
                this.group.add(mesh);
                this.capMeshes.push(mesh);
            }
        }
    }
    setColorPreset(preset) {
        this.preset = preset;
        this.coreMaterial.uniforms.uCoreHotColor.value.setRGB(...preset.coreHotColor, THREE.LinearSRGBColorSpace);
        this.coreMaterial.uniforms.uCoreColor.value.setRGB(...preset.coreColor, THREE.LinearSRGBColorSpace);
        this.coreMaterial.uniforms.uCoreIntensity.value = preset.coreIntensity;
        this.glassMaterial.uniforms.uGlassRimColor.value.setRGB(...preset.glassRimColor, THREE.LinearSRGBColorSpace);
        this.glassMaterial.uniforms.uCoreColor.value.setRGB(...preset.coreColor, THREE.LinearSRGBColorSpace);
        if (this.glassMaterial.uniforms.uSpecTint) {
            this.glassMaterial.uniforms.uSpecTint.value.setRGB(...(preset.specTint ?? [1.0, 0.86, 0.65]), THREE.LinearSRGBColorSpace);
        }
        if (this.glassMaterial.uniforms.uUnlitTint) {
            this.glassMaterial.uniforms.uUnlitTint.value.setRGB(...(preset.unlitTint ?? [0.09, 0.10, 0.12]), THREE.LinearSRGBColorSpace);
        }
    }
    setGlobalOptical(coreBrightness, glassReflectivity) {
        this.coreMaterial.uniforms.uGlobalBrightness.value = coreBrightness;
        this.glassMaterial.uniforms.uGlassReflectivity.value = glassReflectivity;
    }
    applyState(state, time) {
        const power = state.power;
        const drawProgress = THREE.MathUtils.clamp(state.drawProgress, 0, 1);
        const drawStart = THREE.MathUtils.clamp(state.drawStart ?? 0, 0, 1);
        this.coreMaterial.uniforms.uPower.value = power;
        this.coreMaterial.uniforms.uDrawProgress.value = drawProgress;
        this.coreMaterial.uniforms.uDrawStart.value = drawStart;
        this.coreMaterial.uniforms.uTime.value = time;
        this.glassMaterial.uniforms.uPower.value = power;
        this.glassMaterial.uniforms.uDrawProgress.value = drawProgress;
        this.glassMaterial.uniforms.uDrawStart.value = drawStart;
    }
    dispose() {
        for (const g of this.geometries)
            g.dispose();
        this.coreMaterial.dispose();
        this.glassMaterial.dispose();
        this.capMeshes = [];
    }
}
