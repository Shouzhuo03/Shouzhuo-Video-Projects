import * as THREE from 'three';
const GLASS_VERTEX_SHADER =   `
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
const GLASS_FRAGMENT_SHADER =   `
  precision highp float;

  uniform vec3 uGlassRimColor;
  uniform vec3 uCoreColor;
  uniform vec3 uSpecTint;
  uniform vec3 uUnlitTint;
  uniform float uPower;
  uniform float uDrawStart;
  uniform float uDrawProgress;
  uniform float uIsClosed;
  uniform float uElectrodeDim;
  uniform float uGlassReflectivity;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float rProj = sqrt(max(0.0, 1.0 - ndotv * ndotv));

    float edgeSoft = 0.035;
    float headMask = uDrawProgress >= 0.999
      ? 1.0
      : (1.0 - smoothstep(uDrawProgress - edgeSoft, uDrawProgress + 0.008, vUv.x));
    float tailMask = uDrawStart <= 0.001
      ? 1.0
      : smoothstep(uDrawStart - 0.008, uDrawStart + edgeSoft, vUv.x);
    float traceMask = headMask * tailMask;
    float endMask = 1.0;
    if (uIsClosed < 0.5 && uElectrodeDim > 0.001) {
      endMask = smoothstep(0.0, uElectrodeDim * 0.9, vUv.x)
              * smoothstep(0.0, uElectrodeDim * 0.9, 1.0 - vUv.x);
    }

    float lit = clamp(uPower, 0.0, 1.6) * traceMask * mix(0.14, 1.0, endMask);

    float wallGap = smoothstep(0.40, 0.54, rProj) * (1.0 - smoothstep(0.76, 0.88, rProj));

    float outerGlassLine = smoothstep(0.78, 0.92, rProj) * (1.0 - smoothstep(0.975, 1.0, rProj) * 0.35);
    float grazingFresnel = pow(1.0 - ndotv, 4.0);

    vec3 L1 = normalize(vec3(0.24, 0.84, 0.48));
    vec3 L2 = normalize(vec3(-0.52, -0.38, 0.76));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 96.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 32.0);

    vec3 unlitGlass = uUnlitTint * (1.35 * pow(1.0 - ndotv, 2.4))
                    + mix(vec3(0.36, 0.38, 0.44), uSpecTint * 0.55, 0.50) * (spec1 * 1.15 + spec2 * 0.25);
    unlitGlass *= uGlassReflectivity;

    vec3 pureWallBody = uCoreColor * 0.82 * wallGap;
    vec3 rimRefraction = uGlassRimColor * (outerGlassLine * 2.55 + grazingFresnel * 2.35) * uGlassReflectivity;
    vec3 litSpec = mix(uSpecTint, uGlassRimColor * 1.4, 0.40)
                 * (spec1 * 1.45 + spec2 * 0.26) * uGlassReflectivity;

    vec3 finalColor = unlitGlass + (pureWallBody + rimRefraction + litSpec) * lit;

    float alpha = 0.02
                + wallGap * 0.34
                + outerGlassLine * 0.72
                + grazingFresnel * 0.38
                + spec1 * 0.74;
    alpha = clamp(alpha * mix(0.62, 1.0, clamp(lit, 0.0, 1.0)), 0.0, 0.94);

    gl_FragColor = vec4(finalColor, alpha);
  }
`;
export function createNeonGlassMaterial(preset, isClosed, electrodeDim) {
    return new THREE.ShaderMaterial({
        vertexShader: GLASS_VERTEX_SHADER,
        fragmentShader: GLASS_FRAGMENT_SHADER,
        uniforms: {
            uGlassRimColor: { value: new THREE.Color().setRGB(...preset.glassRimColor, THREE.LinearSRGBColorSpace) },
            uCoreColor: { value: new THREE.Color().setRGB(...preset.coreColor, THREE.LinearSRGBColorSpace) },
            uSpecTint: { value: new THREE.Color().setRGB(...(preset.specTint ?? [1.0, 0.86, 0.65]), THREE.LinearSRGBColorSpace) },
            uUnlitTint: { value: new THREE.Color().setRGB(...(preset.unlitTint ?? [0.09, 0.10, 0.12]), THREE.LinearSRGBColorSpace) },
            uPower: { value: 1.0 },
            uDrawStart: { value: 0.0 },
            uDrawProgress: { value: 1.0 },
            uIsClosed: { value: isClosed ? 1.0 : 0.0 },
            uElectrodeDim: { value: electrodeDim },
            uGlassReflectivity: { value: 1.18 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.FrontSide,
        blending: THREE.NormalBlending,
        toneMapped: true,
    });
}
