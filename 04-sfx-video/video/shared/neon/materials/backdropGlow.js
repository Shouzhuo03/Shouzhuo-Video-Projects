import * as THREE from 'three';
const FULLSCREEN_VERT =   `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const KAWASE_DOWN_FRAG =   `
  precision highp float;
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  varying vec2 vUv;

  void main() {
    vec4 sum = texture2D(tDiffuse, vUv) * 4.0;
    sum += texture2D(tDiffuse, vUv - uHalfPixel.xy);
    sum += texture2D(tDiffuse, vUv + uHalfPixel.xy);
    sum += texture2D(tDiffuse, vUv + vec2(uHalfPixel.x, -uHalfPixel.y));
    sum += texture2D(tDiffuse, vUv - vec2(uHalfPixel.x, -uHalfPixel.y));
    gl_FragColor = sum / 8.0;
  }
`;
const KAWASE_UP_FRAG =   `
  precision highp float;
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  varying vec2 vUv;

  void main() {
    vec2 hp = uHalfPixel;
    vec4 sum = texture2D(tDiffuse, vUv + vec2(-hp.x * 2.0, 0.0));
    sum += texture2D(tDiffuse, vUv + vec2(-hp.x, hp.y)) * 2.0;
    sum += texture2D(tDiffuse, vUv + vec2(0.0, hp.y * 2.0));
    sum += texture2D(tDiffuse, vUv + vec2(hp.x, hp.y)) * 2.0;
    sum += texture2D(tDiffuse, vUv + vec2(hp.x * 2.0, 0.0));
    sum += texture2D(tDiffuse, vUv + vec2(hp.x, -hp.y)) * 2.0;
    sum += texture2D(tDiffuse, vUv + vec2(0.0, -hp.y * 2.0));
    sum += texture2D(tDiffuse, vUv + vec2(-hp.x, -hp.y)) * 2.0;
    gl_FragColor = sum / 12.0;
  }
`;
const BACKDROP_VERT =   `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;
const BACKDROP_FRAG =   `
  precision highp float;
  uniform sampler2D tMidSpill;
  uniform sampler2D tWideSpill;
  uniform float uSpillIntensity;
  uniform vec3 uSpillGamma;
  uniform float uVignette;
  uniform float uFilmGrain;
  uniform float uTime;
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 mid = texture2D(tMidSpill, vUv).rgb;
    vec3 wide = texture2D(tWideSpill, vUv).rgb;

    vec3 rawSpill = mid * 0.068 + wide * 0.052;
    vec3 saturatedSpill = pow(max(rawSpill, 0.0), uSpillGamma) * 1.45 * uSpillIntensity;

    vec2 p = (vUv - 0.5) * vec2(1.25, 1.12);
    float r = length(p);
    float vig = smoothstep(0.92, 0.12, r);
    float vigFactor = mix(1.0, vig * vig, uVignette);

    vec3 col = saturatedSpill * vigFactor;

    float n1 = hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0);
    float n2 = hash12(gl_FragCoord.xy + fract(uTime * 29.7 + 0.5) * 100.0);
    float triNoise = (n1 + n2 - 1.0);
    col += triNoise * (0.0018 + uFilmGrain * 0.010);

    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;
export class BackdropGlowPass {
    levels;
    upLevels;
    quadScene;
    quadCamera;
    downMat;
    upMat;
    quadMesh;
    backdropScene;
    backdropCamera;
    backdropMaterial;
    constructor() {
        const baseOpts = {
            type: THREE.HalfFloatType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            wrapS: THREE.ClampToEdgeWrapping,
            wrapT: THREE.ClampToEdgeWrapping,
            depthBuffer: false,
            stencilBuffer: false,
        };
        const dims = [
            [320, 240],
            [160, 120],
            [80, 60],
            [40, 30],
            [20, 15],
        ];
        this.levels = dims.map(([w, h], idx) => new THREE.WebGLRenderTarget(w, h, { ...baseOpts, depthBuffer: idx === 0 }));
        this.upLevels = [
            new THREE.WebGLRenderTarget(40, 30, baseOpts),
            new THREE.WebGLRenderTarget(80, 60, baseOpts),
            new THREE.WebGLRenderTarget(160, 120, baseOpts),
        ];
        this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.quadScene = new THREE.Scene();
        this.downMat = new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERT,
            fragmentShader: KAWASE_DOWN_FRAG,
            uniforms: {
                tDiffuse: { value: null },
                uHalfPixel: { value: new THREE.Vector2(0.005, 0.005) },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.upMat = new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERT,
            fragmentShader: KAWASE_UP_FRAG,
            uniforms: {
                tDiffuse: { value: null },
                uHalfPixel: { value: new THREE.Vector2(0.005, 0.005) },
            },
            depthTest: false,
            depthWrite: false,
        });
        const quadGeo = new THREE.PlaneGeometry(2, 2);
        this.quadMesh = new THREE.Mesh(quadGeo, this.downMat);
        this.quadScene.add(this.quadMesh);
        this.backdropCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.backdropScene = new THREE.Scene();
        this.backdropMaterial = new THREE.ShaderMaterial({
            vertexShader: BACKDROP_VERT,
            fragmentShader: BACKDROP_FRAG,
            uniforms: {
                tMidSpill: { value: this.upLevels[2].texture },  
                tWideSpill: { value: this.upLevels[0].texture },  
                uSpillIntensity: { value: 0.92 },
                uSpillGamma: { value: new THREE.Vector3(1.12, 1.32, 1.55) },
                uVignette: { value: 0.62 },
                uFilmGrain: { value: 0.012 },
                uTime: { value: 0.0 },
            },
            depthTest: false,
            depthWrite: false,
            toneMapped: true,
        });
        const bgMesh = new THREE.Mesh(quadGeo, this.backdropMaterial);
        this.backdropScene.add(bgMesh);
    }
    updateSpill(renderer, scene, camera) {
        const prevTarget = renderer.getRenderTarget();
        const prevAutoClear = renderer.autoClear;
        renderer.autoClear = true;
        renderer.setRenderTarget(this.levels[0]);
        renderer.setClearColor(0x000000, 1);
        renderer.clear();
        renderer.render(scene, camera);
        this.quadMesh.material = this.downMat;
        for (let i = 1; i < this.levels.length; i++) {
            const src = this.levels[i - 1];
            const dst = this.levels[i];
            this.downMat.uniforms.tDiffuse.value = src.texture;
            this.downMat.uniforms.uHalfPixel.value.set(1.0 / src.width, 1.0 / src.height);
            renderer.setRenderTarget(dst);
            renderer.render(this.quadScene, this.quadCamera);
        }
        this.quadMesh.material = this.upMat;
        let currentSrc = this.levels[4];
        for (let i = 0; i < this.upLevels.length; i++) {
            const dst = this.upLevels[i];
            this.upMat.uniforms.tDiffuse.value = currentSrc.texture;
            this.upMat.uniforms.uHalfPixel.value.set(0.75 / dst.width, 0.75 / dst.height);
            renderer.setRenderTarget(dst);
            renderer.render(this.quadScene, this.quadCamera);
            currentSrc = dst;
        }
        renderer.setRenderTarget(prevTarget);
        renderer.autoClear = prevAutoClear;
    }
    dispose() {
        for (const rt of this.levels)
            rt.dispose();
        for (const rt of this.upLevels)
            rt.dispose();
        this.downMat.dispose();
        this.upMat.dispose();
        this.backdropMaterial.dispose();
        this.quadMesh.geometry.dispose();
    }
}
