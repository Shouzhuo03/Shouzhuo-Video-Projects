import * as THREE from 'three';
const CORE_VERTEX_SHADER =   `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;
const CORE_FRAGMENT_SHADER =   `
  precision highp float;

  uniform vec3 uCoreHotColor;
  uniform vec3 uCoreColor;
  uniform float uCoreIntensity;
  uniform float uGlobalBrightness;
  uniform float uPower;
  uniform float uDrawStart;
  uniform float uDrawProgress;
  uniform float uIsClosed;
  uniform float uElectrodeDim;
  uniform float uTime;
  uniform float uSeed;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec2 vUv;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), f);
  }

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

    float edgeSoft = 0.032;
    float headMask = uDrawProgress >= 0.999
      ? 1.0
      : (1.0 - smoothstep(uDrawProgress - edgeSoft, uDrawProgress + 0.004, vUv.x));
    float tailMask = uDrawStart <= 0.001
      ? 1.0
      : smoothstep(uDrawStart - 0.004, uDrawStart + edgeSoft, vUv.x);
    float traceMask = headMask * tailMask;
    float ignitionFront = exp(-pow((vUv.x - uDrawProgress) * 30.0, 2.0))
                        * step(0.01, uDrawProgress) * step(uDrawProgress, 0.99);

    float endMask = 1.0;
    if (uIsClosed < 0.5 && uElectrodeDim > 0.001) {
      float fadeIn = smoothstep(0.0, uElectrodeDim, vUv.x);
      float fadeOut = smoothstep(0.0, uElectrodeDim, 1.0 - vUv.x);
      endMask = mix(0.04, 1.0, fadeIn * fadeOut);
    }

    float gasVar = 0.988 + 0.014 * noise1D(vUv.x * 12.0 + uSeed * 19.3 + uTime * 0.65);
    float acHum = 0.990 + 0.010 * sin(uTime * 42.0 + uSeed * 6.283 + vUv.x * 3.5);

    float hotFilament = pow(ndotv, 5.2);
    float midPlasma = pow(ndotv, 1.25);

    vec3 bodyCol = uCoreColor * (0.45 + 0.92 * midPlasma);
    vec3 filamentCol = uCoreHotColor * (1.85 * hotFilament);
    vec3 litColor = bodyCol + filamentCol;

    float effectivePower = max(uPower, 0.0) * traceMask * endMask * gasVar * acHum;
    effectivePower += ignitionFront * max(uPower, 0.0) * 0.5 * endMask;

    vec3 unlitCore = vec3(0.012, 0.009, 0.008) * (0.35 + 0.65 * ndotv);

    float intensity = uCoreIntensity * uGlobalBrightness;
    vec3 finalColor = mix(unlitCore, litColor * intensity, clamp(effectivePower, 0.0, 1.0));
    if (effectivePower > 1.0) {
      finalColor = litColor * intensity * effectivePower;
    }

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;
export function createNeonCoreMaterial(preset, isClosed, electrodeDim, seed) {
    return new THREE.ShaderMaterial({
        vertexShader: CORE_VERTEX_SHADER,
        fragmentShader: CORE_FRAGMENT_SHADER,
        uniforms: {
            uCoreHotColor: { value: new THREE.Color().setRGB(...preset.coreHotColor, THREE.LinearSRGBColorSpace) },
            uCoreColor: { value: new THREE.Color().setRGB(...preset.coreColor, THREE.LinearSRGBColorSpace) },
            uCoreIntensity: { value: preset.coreIntensity },
            uGlobalBrightness: { value: 1.0 },
            uPower: { value: 1.0 },
            uDrawStart: { value: 0.0 },
            uDrawProgress: { value: 1.0 },
            uIsClosed: { value: isClosed ? 1.0 : 0.0 },
            uElectrodeDim: { value: electrodeDim },
            uTime: { value: 0.0 },
            uSeed: { value: seed },
        },
        toneMapped: true,
        depthWrite: true,
        depthTest: true,
    });
}
