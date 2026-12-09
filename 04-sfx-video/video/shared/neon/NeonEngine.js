import * as THREE from 'three';
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode, } from 'postprocessing';
import { BackdropGlowPass } from './materials/backdropGlow.js';
import { DEFAULT_OPTICAL_SETTINGS } from './presets.js';
import { createTimelineEvaluator, evaluateCameraPose, } from './timeline.js';
export class NeonEngine {
    renderer;
    scene;
    camera;
    composer;
    bloomEffect;
    toneMappingEffect;
    backdropGlow;
    optical;
    sign = null;
    cameraMotion = 'drift';
    duration = 6.0;
    baseCameraDistance = 7.4;
    backdropPass;
    scenePass;
    evaluator = createTimelineEvaluator('showcase', { duration: 6.0 });
    customCameraOverride = false;
    width;
    height;
    pixelRatio;
    constructor(options = {}) {
        this.optical = { ...DEFAULT_OPTICAL_SETTINGS, ...options.optical };
        this.width = options.width ?? options.container?.clientWidth ?? window.innerWidth;
        this.height = options.height ?? options.container?.clientHeight ?? window.innerHeight;
        this.pixelRatio = options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
        this.renderer = new THREE.WebGLRenderer({
            canvas: options.canvas,
            antialias: false,  
            alpha: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: options.preserveDrawingBuffer ?? true,
        });
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.toneMappingExposure = this.optical.exposure;
        this.renderer.autoClear = false;
        if (options.container && !options.canvas) {
            this.renderer.domElement.style.width = '100%';
            this.renderer.domElement.style.height = '100%';
            this.renderer.domElement.style.display = 'block';
            options.container.appendChild(this.renderer.domElement);
        }
        this.scene = new THREE.Scene();
        this.ambientLight = new THREE.AmbientLight(0x3a2820, 0.45);
        this.keyLight = new THREE.DirectionalLight(0xffdfc2, 0.9);
        this.keyLight.position.set(2.5, 4.5, 6.0);
        this.rimLight = new THREE.DirectionalLight(0xff7733, 0.55);
        this.rimLight.position.set(-4.0, -2.0, 4.0);
        this.scene.add(this.ambientLight, this.keyLight, this.rimLight);
        this.camera = new THREE.PerspectiveCamera(34, this.width / Math.max(1, this.height), 0.1, 100);
        this.camera.position.set(0, 0, this.baseCameraDistance);
        this.camera.lookAt(0, 0, 0);
        this.backdropGlow = new BackdropGlowPass();
        this.composer = new EffectComposer(this.renderer, {
            frameBufferType: THREE.HalfFloatType,
            multisampling: 4,
        });
        this.backdropPass = new RenderPass(this.backdropGlow.backdropScene, this.backdropGlow.backdropCamera);
        this.backdropPass.clear = true;
        this.scenePass = new RenderPass(this.scene, this.camera);
        this.scenePass.clear = false;
        this.bloomEffect = new BloomEffect({
            mipmapBlur: true,
            luminanceThreshold: this.optical.bloomThreshold,
            luminanceSmoothing: 0.35,
            intensity: this.optical.bloomIntensity,
            radius: this.optical.bloomRadius,
            levels: 8,
        });
        this.toneMappingEffect = new ToneMappingEffect({
            mode: ToneMappingMode.AGX,
        });
        const effectPass = new EffectPass(this.camera, this.bloomEffect, this.toneMappingEffect);
        this.composer.addPass(this.backdropPass);
        this.composer.addPass(this.scenePass);
        this.composer.addPass(effectPass);
        this.applyOpticalSettings();
    }
    get domElement() {
        return this.renderer.domElement;
    }
    setStudioMood(mode, spillGamma) {
        if (mode === 'cool') {
            this.ambientLight.color.setHex(0x0b1224);
            this.ambientLight.intensity = 0.24;
            this.keyLight.color.setHex(0x6e9eff);
            this.keyLight.intensity = 0.42;
            this.rimLight.color.setHex(0x1848ff);
            this.rimLight.intensity = 0.36;
            const g = spillGamma ?? [1.52, 1.28, 1.08];
            this.backdropGlow.backdropMaterial.uniforms.uSpillGamma.value.set(g[0], g[1], g[2]);
        } else {
            this.ambientLight.color.setHex(0x1c100a);
            this.ambientLight.intensity = 0.22;
            this.keyLight.color.setHex(0xffc088);
            this.keyLight.intensity = 0.40;
            this.rimLight.color.setHex(0xff5a18);
            this.rimLight.intensity = 0.32;
            const g = spillGamma ?? [1.12, 1.32, 1.55];
            this.backdropGlow.backdropMaterial.uniforms.uSpillGamma.value.set(g[0], g[1], g[2]);
        }
    }
    computeSignDistance(sign, paddingFactor = 1.34) {
        if (!sign || sign.boundingBox.isEmpty())
            return this.baseCameraDistance;
        const size = new THREE.Vector3();
        sign.boundingBox.getSize(size);
        const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const aspect = this.camera.aspect;
        const distH = (size.y * 0.5 * paddingFactor) / Math.tan(vFovRad * 0.5);
        const hFovHalfTan = Math.tan(vFovRad * 0.5) * aspect;
        const distW = (size.x * 0.5 * paddingFactor) / Math.max(0.1, hFovHalfTan);
        return Math.max(3.2, distH, distW);
    }
    setSign(sign, autoFrame = true, paddingFactor = 1.32) {
        if (this.sign) {
            this.scene.remove(this.sign.root);
            this.sign.dispose();
        }
        this.sign = sign;
        this.scene.add(sign.root);
        this.sign.setGlobalOptical(this.optical.coreBrightness, this.optical.glassReflectivity);
        if (autoFrame) {
            this.frameSign(paddingFactor);
        }
    }
    frameSign(paddingFactor = 1.34) {
        if (!this.sign || this.sign.boundingBox.isEmpty())
            return;
        const size = new THREE.Vector3();
        this.sign.boundingBox.getSize(size);
        const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const aspect = this.camera.aspect;
        const distH = (size.y * 0.5 * paddingFactor) / Math.tan(vFovRad * 0.5);
        const hFovHalfTan = Math.tan(vFovRad * 0.5) * aspect;
        const distW = (size.x * 0.5 * paddingFactor) / Math.max(0.1, hFovHalfTan);
        this.baseCameraDistance = Math.max(3.2, distH, distW);
        this.camera.position.set(0, 0, this.baseCameraDistance);
        this.camera.lookAt(0, 0, 0);
    }
    setAnimationMode(mode, duration = this.duration) {
        this.duration = duration;
        this.evaluator = createTimelineEvaluator(mode, { duration });
    }
    setTimelineEvaluator(evaluator) {
        this.evaluator = evaluator;
    }
    setCameraOverride(enabled) {
        this.customCameraOverride = enabled;
    }
    updateOpticalSettings(partial) {
        this.optical = { ...this.optical, ...partial };
        this.applyOpticalSettings();
    }
    applyOpticalSettings() {
        const o = this.optical;
        this.renderer.toneMappingExposure = o.exposure;
        this.bloomEffect.intensity = o.bloomIntensity;
        this.bloomEffect.luminanceMaterial.threshold = o.bloomThreshold;
        this.bloomEffect.mipmapBlurPass.radius = o.bloomRadius;
        this.backdropGlow.backdropMaterial.uniforms.uSpillIntensity.value = o.backdropSpill;
        this.backdropGlow.backdropMaterial.uniforms.uVignette.value = o.vignette;
        this.backdropGlow.backdropMaterial.uniforms.uFilmGrain.value = o.filmGrain;
        this.backdropPass.enabled = !o.transparentBackground && o.backdropSpill > 0.001;
        this.scenePass.clear = o.transparentBackground || o.backdropSpill <= 0.001;
        this.renderer.setClearColor(0x000000, o.transparentBackground ? 0 : 1);
        if (this.sign) {
            this.sign.setGlobalOptical(o.coreBrightness, o.glassReflectivity);
        }
    }
    resize(width, height, pixelRatio = this.pixelRatio) {
        this.width = Math.max(1, Math.round(width));
        this.height = Math.max(1, Math.round(height));
        this.pixelRatio = pixelRatio;
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
        this.composer.setSize(this.width, this.height, false);
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
    }
    renderAt(time) {
        if (!this.customCameraOverride) {
            const pose = evaluateCameraPose(this.cameraMotion, time, this.duration, this.baseCameraDistance);
            this.camera.position.set(...pose.position);
            this.camera.lookAt(...pose.target);
        }
        if (this.sign) {
            this.sign.updateAt(time, this.evaluator);
        }
        if (!this.optical.transparentBackground && this.optical.backdropSpill > 0.001) {
            this.backdropGlow.backdropMaterial.uniforms.uTime.value = time;
            this.backdropGlow.updateSpill(this.renderer, this.scene, this.camera);
        }
        this.composer.render();
    }
    renderComposite(time) {
        if (!this.optical.transparentBackground && this.optical.backdropSpill > 0.001) {
            this.backdropGlow.backdropMaterial.uniforms.uTime.value = time;
            this.backdropGlow.updateSpill(this.renderer, this.scene, this.camera);
        }
        this.composer.render();
    }
    dispose() {
        if (this.sign) {
            this.scene.remove(this.sign.root);
            this.sign.dispose();
        }
        this.backdropGlow.dispose();
        this.composer.dispose();
        this.renderer.dispose();
    }
}
