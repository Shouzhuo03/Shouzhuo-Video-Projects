import * as THREE from 'three';

function hash2i(ix, iy, seed) {
  let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

function periodicNoise2D(x, y, periodX, periodY, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((yi % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;

  const n00 = hash2i(x0, y0, seed);
  const n10 = hash2i(x1, y0, seed);
  const n01 = hash2i(x0, y1, seed);
  const n11 = hash2i(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

function fbmPeriodic(u, v, baseFreqX, baseFreqY, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * periodicNoise2D(u * fx, v * fy, fx, fy, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createProceduralDarkBrickTextures(size = 1024, seed = 2026) {
  const heightBuf = new Float32Array(size * size);
  const albedoData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);

  const rows = 16;
  const cols = 8;
  const mortarHalfU = 0.016;  
  const mortarHalfV = 0.046;  
  const bevelU = 0.038;
  const bevelV = 0.095;

  for (let py = 0; py < size; py += 1) {
    const v = py / size;
    for (let px = 0; px < size; px += 1) {
      const u = px / size;
      const idx = py * size + px;

      const warpX = (fbmPeriodic(u, v, 16, 16, 3, seed + 11) - 0.5) * 0.0045;
      const warpY = (fbmPeriodic(u, v, 16, 16, 3, seed + 29) - 0.5) * 0.0045;

      const vv = (v + warpY + 1) % 1;
      const rowF = vv * rows;
      const rowIdx = Math.floor(rowF) % rows;
      const localV = rowF - Math.floor(rowF);

      const rowShift = (rowIdx % 2) * 0.5;
      const uu = (u + warpX + 1) % 1;
      const colF = uu * cols + rowShift;
      const colIdx = Math.floor(colF) % cols;
      const localU = colF - Math.floor(colF);

      const brickSeed = hash2i(colIdx, rowIdx, seed + 7);
      const brickTone = hash2i(colIdx, rowIdx, seed + 43);
      const brickTilt = (hash2i(colIdx, rowIdx, seed + 89) - 0.5) * 0.07;

      const dLeft = smoothstep(mortarHalfU, mortarHalfU + bevelU, localU);
      const dRight = smoothstep(mortarHalfU, mortarHalfU + bevelU, 1 - localU);
      const dBot = smoothstep(mortarHalfV, mortarHalfV + bevelV, localV);
      const dTop = smoothstep(mortarHalfV, mortarHalfV + bevelV, 1 - localV);
      const brickMask = dLeft * dRight * dBot * dTop;

      const macroGrain = fbmPeriodic(u, v, 20, 20, 4, seed + 101);
      const microGrain = fbmPeriodic(u, v, 80, 80, 3, seed + 211);
      const streakGrain = fbmPeriodic(u, v, 12, 48, 2, seed + 307);

      const brickBaseH = 0.74 + brickSeed * 0.14 + (localU - 0.5) * brickTilt;
      const mortarH = 0.12 + macroGrain * 0.08 + microGrain * 0.04;
      const brickH = brickBaseH + (macroGrain - 0.5) * 0.10 + (microGrain - 0.5) * 0.055 + (streakGrain - 0.5) * 0.04;

      const hVal = clamp(mortarH + (brickH - mortarH) * brickMask, 0, 1);
      heightBuf[idx] = hVal;

      const mortarLum = 9 + macroGrain * 5;
      const brickLum = 22 + brickTone * 11 + (macroGrain - 0.5) * 6;
      const lum = mortarLum + (brickLum - mortarLum) * brickMask;

      const p4 = idx * 4;
      albedoData[p4] = clamp(Math.round(lum * 0.96), 0, 255);
      albedoData[p4 + 1] = clamp(Math.round(lum * 0.98), 0, 255);
      albedoData[p4 + 2] = clamp(Math.round(lum * 1.03), 0, 255);
      albedoData[p4 + 3] = 255;

      const mortarRough = 0.93 + microGrain * 0.05;
      const brickRough = 0.46 + brickSeed * 0.14 + macroGrain * 0.14;
      const rVal = clamp(mortarRough + (brickRough - mortarRough) * brickMask, 0.34, 0.99);
      const rByte = Math.round(rVal * 255);
      roughData[p4] = rByte;
      roughData[p4 + 1] = rByte;
      roughData[p4 + 2] = rByte;
      roughData[p4 + 3] = 255;
    }
  }

  const strength = 4.2;
  for (let py = 0; py < size; py += 1) {
    const ym = (py - 1 + size) % size;
    const yp = (py + 1) % size;
    for (let px = 0; px < size; px += 1) {
      const xm = (px - 1 + size) % size;
      const xp = (px + 1) % size;

      const tl = heightBuf[ym * size + xm];
      const tc = heightBuf[ym * size + px];
      const tr = heightBuf[ym * size + xp];
      const ml = heightBuf[py * size + xm];
      const mr = heightBuf[py * size + xp];
      const bl = heightBuf[yp * size + xm];
      const bc = heightBuf[yp * size + px];
      const br = heightBuf[yp * size + xp];

      const dX = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dY = (bl + 2 * bc + br) - (tl + 2 * tc + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p4 = (py * size + px) * 4;
      normalData[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      normalData[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalData[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalData[p4 + 3] = 255;
    }
  }

  function makeTex(data, isColor) {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  return {
    albedoMap: makeTex(albedoData, true),
    normalMap: makeTex(normalData, false),
    roughnessMap: makeTex(roughData, false),
  };
}

export function createNeonStudioWall({
  width = 48,
  height = 32,
  wallZ = -0.36,
  repeatX = 5.4,
  repeatY = 3.6,
  normalScale = 1.35,
  lightCount = 7,
} = {}) {
  const textures = createProceduralDarkBrickTextures(1024, 2026);
  for (const tex of [textures.albedoMap, textures.normalMap, textures.roughnessMap]) {
    tex.repeat.set(repeatX, repeatY);
  }

  const geometry = new THREE.PlaneGeometry(width, height, 1, 1);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: textures.albedoMap,
    normalMap: textures.normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: textures.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0, wallZ);
  mesh.receiveShadow = false;
  mesh.renderOrder = 0;

  const lightGroup = new THREE.Group();
  const lights = [];
  for (let i = 0; i < lightCount; i += 1) {
    const pt = new THREE.PointLight(0xffffff, 0, 8.8, 2.25);
    pt.position.set(0, 0, wallZ + 0.52);
    lightGroup.add(pt);
    lights.push(pt);
  }

  function configureLightsForSign(sign, colorHex) {
    if (!sign || sign.boundingBox.isEmpty()) return;
    const min = sign.boundingBox.min;
    const max = sign.boundingBox.max;
    const cy = (min.y + max.y) * 0.5;
    const spanX = max.x - min.x;
    const margin = spanX * 0.07;

    for (let i = 0; i < lights.length; i += 1) {
      const u = lights.length > 1 ? i / (lights.length - 1) : 0.5;
      const lx = min.x + margin + (spanX - margin * 2) * u;
      lights[i].position.set(lx, cy, wallZ + 0.62);
      lights[i].color.setHex(colorHex);
    }
  }

  function updateLightsFromSign(sign, baseIntensity = 3.2, distance = 13.5) {
    if (!sign || sign.segments.length === 0) {
      for (const l of lights) l.intensity = 0;
      return;
    }

    const minX = sign.boundingBox.min.x;
    const maxX = sign.boundingBox.max.x;
    const span = Math.max(0.5, maxX - minX);
    const radius = span / Math.max(2, lights.length * 0.72);

    const totalG = Math.max(1, sign.totalGroups);
    const groupPower = new Float32Array(totalG);
    const groupCount = new Float32Array(totalG);
    for (const seg of sign.segments) {
      const g = Math.min(totalG - 1, Math.max(0, seg.groupIndex));
      groupPower[g] += seg.coreMaterial.uniforms.uPower.value;
      groupCount[g] += 1;
    }
    for (let g = 0; g < totalG; g += 1) {
      if (groupCount[g] > 0) groupPower[g] /= groupCount[g];
    }

    for (let i = 0; i < lights.length; i += 1) {
      const l = lights[i];
      let wSum = 0;
      let pSum = 0;
      for (let g = 0; g < totalG; g += 1) {
        const gx = minX + (span * (g + 0.5)) / totalG;
        const dx = Math.abs(gx - l.position.x);
        const w = Math.exp(-(dx * dx) / (2 * radius * radius));
        wSum += w;
        pSum += w * groupPower[g];
      }
      const localPower = wSum > 1e-4 ? pSum / wSum : 0;
      l.distance = distance;
      l.intensity = Math.max(0, localPower) * baseIntensity;
    }
  }

  function setNormalScale(scale) {
    material.normalScale.set(scale, scale);
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
    textures.albedoMap.dispose();
    textures.normalMap.dispose();
    textures.roughnessMap.dispose();
  }

  return {
    mesh,
    material,
    lightGroup,
    lights,
    wallZ,
    configureLightsForSign,
    updateLightsFromSign,
    setNormalScale,
    dispose,
  };
}

export function createNeonSignLightBank({
  wallZ = -0.38,
  lightCount = 6,
  colorHex = 0xffffff,
} = {}) {
  const group = new THREE.Group();
  group.name = 'neon-sign-light-bank';
  const lights = [];
  for (let i = 0; i < lightCount; i += 1) {
    const pt = new THREE.PointLight(colorHex, 0, 8.8, 2.25);
    pt.position.set(0, 0, wallZ + 0.56);
    group.add(pt);
    lights.push(pt);
  }

  function configureForSign(sign, nextColorHex = colorHex) {
    if (!sign || sign.boundingBox.isEmpty()) return;
    const min = sign.boundingBox.min;
    const max = sign.boundingBox.max;
    const cy = (min.y + max.y) * 0.5;
    const spanX = max.x - min.x;
    const margin = spanX * 0.07;

    for (let i = 0; i < lights.length; i += 1) {
      const u = lights.length > 1 ? i / (lights.length - 1) : 0.5;
      const lx = min.x + margin + (spanX - margin * 2) * u;
      lights[i].position.set(lx, cy, wallZ + 0.62);
      lights[i].color.setHex(nextColorHex);
    }
  }

  function updateFromSign(sign, baseIntensity = 3.2, distance = 9.2) {
    if (!sign || sign.segments.length === 0) {
      for (const l of lights) l.intensity = 0;
      return;
    }

    const minX = sign.boundingBox.min.x;
    const maxX = sign.boundingBox.max.x;
    const span = Math.max(0.5, maxX - minX);
    const radius = span / Math.max(2, lights.length * 0.72);

    const totalG = Math.max(1, sign.totalGroups);
    const groupPower = new Float32Array(totalG);
    const groupCount = new Float32Array(totalG);
    for (const seg of sign.segments) {
      const g = Math.min(totalG - 1, Math.max(0, seg.groupIndex));
      groupPower[g] += seg.coreMaterial.uniforms.uPower.value;
      groupCount[g] += 1;
    }
    for (let g = 0; g < totalG; g += 1) {
      if (groupCount[g] > 0) groupPower[g] /= groupCount[g];
    }

    for (let i = 0; i < lights.length; i += 1) {
      const l = lights[i];
      let wSum = 0;
      let pSum = 0;
      for (let g = 0; g < totalG; g += 1) {
        const gx = minX + (span * (g + 0.5)) / totalG;
        const dx = Math.abs(gx - l.position.x);
        const w = Math.exp(-(dx * dx) / (2 * radius * radius));
        wSum += w;
        pSum += w * groupPower[g];
      }
      const localPower = wSum > 1e-4 ? pSum / wSum : 0;
      l.distance = distance;
      l.intensity = Math.max(0, localPower) * baseIntensity;
    }
  }

  function dispose() {
    lights.length = 0;
  }

  return {
    group,
    lights,
    configureForSign,
    updateFromSign,
    dispose,
  };
}

export function buildSignStandoffs(sign, wallZ = -0.36, countPerGroup = 1) {
  const group = new THREE.Group();
  group.name = 'neon-standoffs';
  const depth = Math.abs(wallZ) + 0.02;
  const pinGeo = new THREE.CylinderGeometry(0.017, 0.021, depth, 8);
  pinGeo.rotateX(Math.PI * 0.5);
  const collarGeo = new THREE.CylinderGeometry(0.036, 0.038, 0.026, 10);
  collarGeo.rotateX(Math.PI * 0.5);

  const pinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x181a20),
    roughness: 0.48,
    metalness: 0.72,
  });

  sign.root.updateMatrixWorld(true);
  const placedGroups = new Set();
  const box = new THREE.Box3();
  const center = new THREE.Vector3();

  for (const seg of sign.segments) {
    if (placedGroups.has(seg.groupIndex) && countPerGroup <= 1) continue;
    placedGroups.add(seg.groupIndex);
    box.setFromObject(seg.group);
    if (box.isEmpty()) continue;
    box.getCenter(center);
    sign.root.worldToLocal(center);
    center.add(sign.root.position);

    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(center.x, center.y, wallZ * 0.5 - 0.03);
    group.add(pin);

    const base = new THREE.Mesh(collarGeo, pinMat);
    base.position.set(center.x, center.y, wallZ + 0.014);
    group.add(base);
  }

  return {
    group,
    dispose() {
      pinGeo.dispose();
      collarGeo.dispose();
      pinMat.dispose();
    },
  };
}
