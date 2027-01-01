import * as THREE from 'three';

/**
 * Exact parametric outer radius profile of our minimalist ceramic stoneware pot.
 * y = 0.00 (foot resting on ground) -> y = 0.96 (top lip rim).
 */
export const POT_HEIGHT = 0.96;
export const SOIL_SURFACE_Y = 0.875;

const PROFILE_POINTS: Array<[number, number]> = [
  [0.0, 0.34],
  [0.04, 0.35],
  [0.06, 0.39],
  [0.14, 0.45],
  [0.26, 0.515],
  [0.40, 0.562],
  [0.54, 0.588],
  [0.68, 0.600],
  [0.80, 0.606],
  [0.90, 0.612],
  [0.94, 0.620],
  [0.96, 0.605],
];

const outerProfileCurve = new THREE.SplineCurve(
  PROFILE_POINTS.map(([y, r]) => new THREE.Vector2(r, y)),
);

export function potOuterRadiusAtY(y: number): number {
  const clampedY = Math.max(0, Math.min(POT_HEIGHT, y));
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * 0.5;
    if (outerProfileCurve.getPoint(mid).y < clampedY) lo = mid;
    else hi = mid;
  }
  return outerProfileCurve.getPoint((lo + hi) * 0.5).x;
}

export function getPotSurfacePointAndNormal(
  theta: number,
  y: number,
  outPos: THREE.Vector3,
  outNormal: THREE.Vector3,
): void {
  const clampedY = Math.max(0.08, Math.min(0.90, y));
  const eps = 0.012;
  const r = potOuterRadiusAtY(clampedY);
  const rUp = potOuterRadiusAtY(Math.min(POT_HEIGHT, clampedY + eps));
  const rDn = potOuterRadiusAtY(Math.max(0, clampedY - eps));
  const drdy = (rUp - rDn) / (2 * eps);

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  outPos.set(r * cosT, clampedY, r * sinT);
  outNormal.set(cosT, -drdy, sinT).normalize();
}

export function soilHeightAt(x: number, z: number): number {
  const d = Math.sqrt(x * x + z * z);
  const maxR = 0.555;
  const t = Math.min(1, d / maxR);
  const dome = (1 - t * t) * 0.052;
  const ripple = Math.sin(x * 16 + z * 9) * 0.0045 + Math.cos(z * 19 - x * 11) * 0.0035;
  return SOIL_SURFACE_Y + dome + ripple * (1 - t * 0.5);
}

function createStonewareTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const grad = aCtx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#625a54');
  grad.addColorStop(0.18, '#857b73');
  grad.addColorStop(0.55, '#a89f97');
  grad.addColorStop(0.88, '#bab1a8');
  grad.addColorStop(1.0, '#d2c9c0');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgb(172,172,172)';
  rCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave =
      Math.sin(y * 0.14) * 0.5 +
      Math.sin(y * 0.42 + 1.2) * 0.3 +
      Math.sin(y * 1.15) * 0.2;
    const alpha = 0.024 + Math.abs(wave) * 0.022;
    aCtx.fillStyle = wave > 0 ? `rgba(255,248,242,${alpha})` : `rgba(38,32,28,${alpha})`;
    aCtx.fillRect(0, y, size, 1);

    const bVal = Math.round(128 + wave * 24);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, size, 1);

    const rimFactor = y < size * 0.16 ? 1 - y / (size * 0.16) : 0;
    const rVal = Math.round(176 - rimFactor * 74 + wave * 12);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, 1);
  }

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.4 + rand() * 1.3;
    const dark = rand() > 0.28;
    aCtx.fillStyle = dark
      ? `rgba(42,35,31,${0.08 + rand() * 0.18})`
      : `rgba(245,239,232,${0.08 + rand() * 0.14})`;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    const bv = dark ? 95 : 155;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

function createSoilTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d')!;

  ctx.fillStyle = '#291e17';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(108,108,108)';
  bCtx.fillRect(0, 0, size, size);

  let seed = 4209;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 7200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1 + rand() * 5.2;
    const tone = rand();
    if (tone < 0.56) {
      ctx.fillStyle = `rgba(32,22,16,${0.42 + rand() * 0.45})`;
      bCtx.fillStyle = `rgba(52,52,52,0.45)`;
    } else if (tone < 0.93) {
      ctx.fillStyle = `rgba(74,52,38,${0.25 + rand() * 0.35})`;
      bCtx.fillStyle = `rgba(198,198,198,0.42)`;
    } else {
      ctx.fillStyle = `rgba(170,158,144,${0.3 + rand() * 0.24})`;
      bCtx.fillStyle = `rgba(240,240,240,0.5)`;
    }
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    bCtx.beginPath();
    bCtx.arc(x, y, rad * 0.9, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.49,
  );
  grad.addColorStop(0.0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.42, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0.12)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Tiny delicate groundcover sprout (cotyledon / moss tuft) tucked around the soil edge
 * to enrich the base of the pot while keeping ONE single main lily stem.
 */
function buildGroundSprout(
  leafGeo: THREE.BufferGeometry,
  stemGeo: THREE.BufferGeometry,
  leafMat: THREE.Material,
  stemMat: THREE.Material,
  scale: number,
  rotY: number,
): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.scale.set(scale, scale, scale);
  stem.position.y = 0.0;
  g.add(stem);

  const count = 2 + (Math.abs(Math.sin(rotY * 7)) > 0.45 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const a = rotY + (i / count) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.y = 0.068 * scale;
    leaf.rotation.y = a;
    leaf.rotation.x = -0.45;
    leaf.scale.setScalar(scale * (0.85 + i * 0.08));
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

export interface PotBundle {
  group: THREE.Group;
  potBodyMesh: THREE.Mesh;
  soilMesh: THREE.Mesh;
  soilMaterial: THREE.MeshStandardMaterial;
  wetnessTarget: { value: number };
  updateSoilStir: (elapsed: number, stirImpulse: number) => void;
  dispose: () => void;
}

export function createPotAndSoil(maxAnisotropy: number): PotBundle {
  const group = new THREE.Group();
  group.name = 'PotAndSoilAssembly';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const ceramicTex = createStonewareTextures(maxAnisotropy);
  textures.push(ceramicTex.map, ceramicTex.roughnessMap, ceramicTex.bumpMap);

  const soilTex = createSoilTextures(maxAnisotropy);
  textures.push(soilTex.map, soilTex.bumpMap);

  const lathePts: THREE.Vector2[] = [];
  lathePts.push(new THREE.Vector2(0.0, 0.0));
  const outerSamples = 40;
  for (let i = 0; i <= outerSamples; i++) {
    lathePts.push(outerProfileCurve.getPoint(i / outerSamples));
  }
  lathePts.push(new THREE.Vector2(0.585, 0.968));
  lathePts.push(new THREE.Vector2(0.562, 0.955));
  lathePts.push(new THREE.Vector2(0.548, 0.915));
  lathePts.push(new THREE.Vector2(0.542, 0.80));

  const potGeo = new THREE.LatheGeometry(lathePts, 72);
  potGeo.computeVertexNormals();
  geometries.push(potGeo);

  const potMat = new THREE.MeshPhysicalMaterial({
    map: ceramicTex.map,
    roughnessMap: ceramicTex.roughnessMap,
    bumpMap: ceramicTex.bumpMap,
    bumpScale: 0.0045,
    roughness: 0.72,
    metalness: 0.02,
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
  });
  materials.push(potMat);

  const potBodyMesh = new THREE.Mesh(potGeo, potMat);
  potBodyMesh.name = 'PotOuterWall';
  potBodyMesh.castShadow = true;
  potBodyMesh.receiveShadow = true;
  potBodyMesh.layers.enable(1);
  group.add(potBodyMesh);

  // Subtle recessed brushed-brass foot ring
  const bandGeo = new THREE.CylinderGeometry(0.394, 0.376, 0.022, 64, 1, true);
  geometries.push(bandGeo);
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xc8a67c,
    metalness: 0.88,
    roughness: 0.32,
    side: THREE.DoubleSide,
  });
  materials.push(bandMat);
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  bandMesh.position.y = 0.054;
  group.add(bandMesh);

  // Contoured soil mound
  const rings = 20;
  const segs = 56;
  const sPos: number[] = [];
  const sUv: number[] = [];
  const sIdx: number[] = [];
  const maxR = 0.555;

  for (let ir = 0; ir <= rings; ir++) {
    const t = ir / rings;
    const r = t * maxR;
    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = soilHeightAt(x, z);
      sPos.push(x, y, z);
      sUv.push(0.5 + x / (maxR * 2), 0.5 + z / (maxR * 2));
    }
  }
  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
      const b = a + 1;
      const c = (ir + 1) * stride + is;
      const d = c + 1;
      sIdx.push(a, c, b, b, c, d);
    }
  }

  const contouredSoilGeo = new THREE.BufferGeometry();
  contouredSoilGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  contouredSoilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  contouredSoilGeo.setIndex(sIdx);
  contouredSoilGeo.computeVertexNormals();
  geometries.push(contouredSoilGeo);

  const soilMaterial = new THREE.MeshStandardMaterial({
    map: soilTex.map,
    bumpMap: soilTex.bumpMap,
    bumpScale: 0.026,
    roughness: 0.94,
    metalness: 0.02,
    color: new THREE.Color(0xcab9ab),
  });
  materials.push(soilMaterial);

  const soilMesh = new THREE.Mesh(contouredSoilGeo, soilMaterial);
  soilMesh.name = 'SoilSurface';
  soilMesh.receiveShadow = true;
  soilMesh.layers.enable(1);
  group.add(soilMesh);

  // Natural soil crumbs (InstancedMesh)
  const crumbGeo = new THREE.DodecahedronGeometry(0.014, 0);
  geometries.push(crumbGeo);
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a20,
    roughness: 0.96,
    metalness: 0.0,
  });
  materials.push(crumbMat);
  const crumbCount = 58;
  const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, crumbCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const baseCrumbData: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number }> = [];
  let cSeed = 9187;
  const cRand = () => {
    cSeed = (cSeed * 16807) % 2147483647;
    return (cSeed - 1) / 2147483646;
  };
  for (let i = 0; i < crumbCount; i++) {
    const r = 0.085 + Math.sqrt(cRand()) * 0.42;
    const a = cRand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = soilHeightAt(x, z) + 0.002;
    const sx = 0.6 + cRand() * 1.15;
    const sy = sx * (0.45 + cRand() * 0.38);
    const sz = sx * (0.7 + cRand() * 0.5);
    const rx = cRand() * 3;
    const ry = cRand() * 3;
    const rz = cRand() * 3;
    baseCrumbData.push({ x, y, z, sx, sy, sz, rx, ry, rz });
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    crumbs.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.06 + cRand() * 0.02, 0.25, 0.13 + cRand() * 0.12);
    crumbs.setColorAt(i, color);
  }
  crumbs.instanceMatrix.needsUpdate = true;
  if (crumbs.instanceColor) crumbs.instanceColor.needsUpdate = true;
  crumbs.computeBoundingSphere();
  crumbs.receiveShadow = true;
  group.add(crumbs);

  // Subtle organic velvety green moss patches nestled around soil surface
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x3b5933,
    roughness: 0.92,
    metalness: 0.0,
  });
  materials.push(mossMat);
  const mossGeo = new THREE.SphereGeometry(0.045, 10, 8);
  geometries.push(mossGeo);
  const mossSpots: Array<[number, number, number]> = [
    [0.19, 0.16, 1.0],
    [-0.22, 0.14, 0.85],
    [0.14, -0.24, 0.9],
    [-0.18, -0.21, 0.78],
    [0.31, -0.05, 0.7],
    [-0.29, -0.02, 0.75],
    [0.02, 0.28, 0.82],
  ];
  for (const [mx, mz, sc] of mossSpots) {
    const tuft = new THREE.Mesh(mossGeo, mossMat);
    tuft.position.set(mx, soilHeightAt(mx, mz) - 0.004, mz);
    tuft.scale.set(sc * 1.45, sc * 0.34, sc * 1.2);
    tuft.receiveShadow = true;
    group.add(tuft);
  }

  // Tiny delicate soil-edge green sprouts (groundcover detail — NOT extra lily stems!)
  const miniLeafShape = new THREE.Shape();
  miniLeafShape.moveTo(0, 0);
  miniLeafShape.bezierCurveTo(0.02, 0.015, 0.022, 0.048, 0, 0.068);
  miniLeafShape.bezierCurveTo(-0.022, 0.048, -0.02, 0.015, 0, 0);
  const miniLeafGeo = new THREE.ExtrudeGeometry(miniLeafShape, {
    depth: 0.003,
    bevelEnabled: false,
  });
  const miniStemGeo = new THREE.CylinderGeometry(0.0045, 0.006, 0.072, 6);
  miniStemGeo.translate(0, 0.036, 0);
  geometries.push(miniLeafGeo, miniStemGeo);

  const sproutLeafMat = new THREE.MeshStandardMaterial({
    color: 0x4c804a,
    roughness: 0.56,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });
  const sproutStemMat = new THREE.MeshStandardMaterial({
    color: 0x3b6638,
    roughness: 0.62,
  });
  materials.push(sproutLeafMat, sproutStemMat);

  const sprouts: THREE.Group[] = [];
  const sproutCoords: Array<[number, number, number, number]> = [
    [0.24, 0.22, 1.05, 0.3],
    [-0.27, 0.18, 0.92, 1.6],
    [0.18, -0.27, 0.85, 2.5],
    [-0.22, -0.26, 0.96, 4.1],
    [0.34, -0.06, 0.78, 5.0],
    [-0.08, 0.31, 0.84, 0.9],
  ];
  for (const [sx, sz, sc, ry] of sproutCoords) {
    const sp = buildGroundSprout(miniLeafGeo, miniStemGeo, sproutLeafMat, sproutStemMat, sc, ry);
    sp.position.set(sx, soilHeightAt(sx, sz) - 0.006, sz);
    group.add(sp);
    sprouts.push(sp);
  }

  // Contact shadow right under the pot base
  const shadowTex = createContactShadowTexture();
  textures.push(shadowTex);
  const shadowGeo = new THREE.PlaneGeometry(1.78, 1.78);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  materials.push(shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = -0.002;
  group.add(shadowPlane);

  const wetnessTarget = { value: 0 };

  const updateSoilStir = (elapsed: number, stirImpulse: number) => {
    // Gentle breeze sway on tiny groundcover sprouts
    sprouts.forEach((sp, i) => {
      sp.rotation.z = Math.sin(elapsed * 1.1 + i * 1.7) * 0.04;
    });
    if (stirImpulse > 0.01) {
      for (let i = 0; i < crumbCount; i++) {
        const b = baseCrumbData[i];
        const hop = Math.abs(Math.sin(elapsed * 16 + i)) * stirImpulse * 0.025;
        dummy.position.set(b.x, b.y + hop, b.z);
        dummy.rotation.set(b.rx + stirImpulse * 0.4, b.ry + stirImpulse * 0.6, b.rz);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        crumbs.setMatrixAt(i, dummy.matrix);
      }
      crumbs.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    group,
    potBodyMesh,
    soilMesh,
    soilMaterial,
    wetnessTarget,
    updateSoilStir,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
