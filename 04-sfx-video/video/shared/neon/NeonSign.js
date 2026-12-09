import * as THREE from 'three';
import { layoutSingleLineText } from './paths/singleLineFont.js';
import { buildNeonShape, parseSvgPathToPolylines } from './paths/shapes.js';
import { NeonTubeSegment } from './NeonTube.js';
import { resolveColorPreset } from './presets.js';
export class NeonSign {
    root;
    segments = [];
    totalGroups;
    boundingBox;
    constructor(elements, options = {}) {
        this.root = new THREE.Group();
        this.root.name = 'neon-sign';
        const defaultPreset = resolveColorPreset(options.color);
        const tubeOptions = options.tubeOptions ?? {};
        let nextGroupIdx = 0;
        let seedCounter = 1;
        const allStrokes = [];
        for (const el of elements) {
            const elPreset = el.color ? resolveColorPreset(el.color) : defaultPreset;
            const ox = el.x ?? 0;
            const oy = el.y ?? 0;
            const oz = el.z ?? 0;
            if (el.type === 'text') {
                const size = el.size ?? 1.0;
                const layout = layoutSingleLineText(el.text, size, el.letterSpacing ?? 0.16);
                for (const ch of layout.chars) {
                    const gIdx = nextGroupIdx++;
                    for (const pl of ch.polylines) {
                        allStrokes.push({
                            preset: elPreset,
                            stroke: {
                                points: pl.points.map((p) => new THREE.Vector3(p.x + ox, p.y + oy, p.z + oz)),
                                closed: pl.closed,
                                radius: el.radius,
                                groupIndex: gIdx,
                                tag: el.tag ? `${el.tag}:${ch.char}` : `char-${gIdx}:${ch.char}`,
                            },
                        });
                    }
                }
            }
            else if (el.type === 'shape') {
                const gIdx = nextGroupIdx++;
                const polylines = buildNeonShape(el.shape, el.size ?? 1.0, el.aspect ?? 1.0, el.rotation ?? 0);
                for (const pl of polylines) {
                    allStrokes.push({
                        preset: elPreset,
                        stroke: {
                            points: pl.points.map((p) => new THREE.Vector3(p.x + ox, p.y + oy, p.z + oz)),
                            closed: pl.closed,
                            radius: el.radius,
                            groupIndex: gIdx,
                            tag: el.tag ?? `shape:${el.shape}`,
                        },
                    });
                }
            }
            else if (el.type === 'svg') {
                const gIdx = nextGroupIdx++;
                const polylines = parseSvgPathToPolylines(el.d, el.size ?? 1.0);
                for (const pl of polylines) {
                    allStrokes.push({
                        preset: elPreset,
                        stroke: {
                            points: pl.points.map((p) => new THREE.Vector3(p.x + ox, p.y + oy, p.z + oz)),
                            closed: pl.closed,
                            radius: el.radius,
                            groupIndex: gIdx,
                            tag: el.tag ?? `svg-${gIdx}`,
                        },
                    });
                }
            }
            else if (el.type === 'custom') {
                const scale = el.scale ?? 1.0;
                for (const st of el.strokes) {
                    const gIdx = st.groupIndex ?? nextGroupIdx++;
                    allStrokes.push({
                        preset: elPreset,
                        stroke: {
                            ...st,
                            points: st.points.map((p) => new THREE.Vector3(p.x * scale + ox, p.y * scale + oy, p.z * scale + oz)),
                            radius: st.radius ?? el.radius,
                            groupIndex: gIdx,
                            tag: st.tag ?? el.tag,
                        },
                    });
                }
            }
        }
        this.totalGroups = Math.max(1, nextGroupIdx);
        for (const item of allStrokes) {
            const seg = new NeonTubeSegment(item.stroke, item.preset, tubeOptions, seedCounter++);
            this.segments.push(seg);
            this.root.add(seg.group);
        }
        this.boundingBox = new THREE.Box3().setFromObject(this.root);
        if ((options.autoCenter ?? true) && !this.boundingBox.isEmpty()) {
            const center = new THREE.Vector3();
            this.boundingBox.getCenter(center);
            this.root.position.set(-center.x, -center.y, 0);
            this.root.updateMatrixWorld(true);
            this.boundingBox.setFromObject(this.root);
        }
    }
    setColorPreset(presetInput) {
        const preset = resolveColorPreset(presetInput);
        for (const seg of this.segments) {
            seg.setColorPreset(preset);
        }
    }
    setGlobalOptical(coreBrightness, glassReflectivity) {
        for (const seg of this.segments) {
            seg.setGlobalOptical(coreBrightness, glassReflectivity);
        }
    }
    updateAt(time, evaluator) {
        for (let i = 0; i < this.segments.length; i++) {
            const seg = this.segments[i];
            const state = evaluator(time, i, seg.groupIndex, this.totalGroups, seg.tag);
            seg.applyState(state, time);
        }
    }
    dispose() {
        for (const seg of this.segments) {
            seg.dispose();
        }
        this.segments.length = 0;
    }
}
