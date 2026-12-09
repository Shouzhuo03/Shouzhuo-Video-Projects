import * as THREE from 'three';

export function createOpticalPostPipeline(renderer, width, height) {
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 4,
  });

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    tDiffuse: { value: renderTarget.texture },
    uResolution: { value: new THREE.Vector2(width, height) },
    uDistortion: { value: 0.36 },
    uEdgeBlurPx: { value: 1.8 },
    uDefocusPx: { value: 0.0 },
    uChroma: { value: 0.0022 },
    uVignette: { value: 0.16 },
    uGrain: { value: 0.012 },
    uTime: { value: 0.0 },
    uAspect: { value: width / height },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader:   `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader:   `
      precision highp float;

      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uDistortion;
      uniform float uEdgeBlurPx;
      uniform float uDefocusPx;
      uniform float uChroma;
      uniform float uVignette;
      uniform float uGrain;
      uniform float uTime;
      uniform float uAspect;

      varying vec2 vUv;

      vec3 linearToSrgb(vec3 c) {
        vec3 lo = c * 12.92;
        vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
        return mix(lo, hi, step(vec3(0.0031308), c));
      }

      vec2 radialCoords(vec2 p) {
        return (uAspect > 1.0) ? vec2(p.x, p.y / uAspect) : vec2(p.x * uAspect, p.y);
      }

      vec2 distortUv(vec2 uv, float k) {
        vec2 p = (uv - 0.5) * 2.0;
        vec2 radial = radialCoords(p);
        float r2 = dot(radial, radial);
        float minSpan = (uAspect > 1.0) ? (1.0 / uAspect) : uAspect;
        float maxR2 = minSpan * minSpan + 1.0;
        float cornerScale = 1.0 + k * maxR2 * 0.50 + k * k * maxR2 * maxR2 * 0.07;
        float factor = (1.0 + k * r2 * 0.55 + k * k * r2 * r2 * 0.08) / cornerScale;
        return p * factor * 0.5 + 0.5;
      }

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec2 baseUv = distortUv(vUv, uDistortion);
        vec2 centered = (vUv - 0.5) * 2.0;
        vec2 radial = radialCoords(centered);
        float r = length(radial);

        float resScale = min(uResolution.x, uResolution.y) / 540.0;
        float edgeFactor = smoothstep(0.35, 1.15, r);
        float blurPx = (uDefocusPx + uEdgeBlurPx * edgeFactor) * resScale;

        vec2 texel = 1.0 / uResolution;
        vec3 col = vec3(0.0);

        vec2 chromaDir = centered * (uChroma * smoothstep(0.22, 1.20, r));

        if (blurPx < 0.22) {
          float cr = texture2D(tDiffuse, clamp(baseUv + chromaDir, 0.001, 0.999)).r;
          float cg = texture2D(tDiffuse, clamp(baseUv, 0.001, 0.999)).g;
          float cb = texture2D(tDiffuse, clamp(baseUv - chromaDir, 0.001, 0.999)).b;
          col = vec3(cr, cg, cb);
        } else {
          const float GOLDEN_ANGLE = 2.39996323;
          float totalW = 0.0;
          vec3 acc = vec3(0.0);
          float jitter = hash12(gl_FragCoord.xy + fract(uTime * 19.31) * 113.0) * 6.28318;
          for (int i = 0; i < 32; i++) {
            float fi = float(i);
            float normR = sqrt((fi + 0.5) / 32.0);
            float rad = normR * blurPx;
            float ang = fi * GOLDEN_ANGLE + jitter * 0.25;
            vec2 off = vec2(cos(ang), sin(ang)) * rad * texel;
            float w = exp(-normR * normR * 1.45);
            vec2 suv = clamp(baseUv + off, 0.001, 0.999);
            float cr = texture2D(tDiffuse, clamp(suv + chromaDir, 0.001, 0.999)).r;
            float cg = texture2D(tDiffuse, suv).g;
            float cb = texture2D(tDiffuse, clamp(suv - chromaDir, 0.001, 0.999)).b;
            acc += vec3(cr, cg, cb) * w;
            totalW += w;
          }
          col = acc / totalW;
        }

        float vig = 1.0 - uVignette * smoothstep(0.55, 1.45, r);
        col *= vig;
        col = linearToSrgb(col);

        float luma = max(col.r, max(col.g, col.b));
        float g = hash12(gl_FragCoord.xy + fract(uTime * 37.13) * 517.0) - 0.5;
        col += g * uGrain * smoothstep(0.02, 0.10, luma);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  postScene.add(quad);

  return {
    renderTarget,
    uniforms,
    resize(w, h) {
      renderTarget.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
      uniforms.uAspect.value = w / h;
    },
    render(scene, camera) {
      renderer.setRenderTarget(renderTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);
    },
    dispose() {
      renderTarget.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
