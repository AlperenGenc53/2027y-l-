import * as THREE from 'three';
import type { OrnamentId } from '../config/gardenConfig';
import { getPotSurfacePointAndNormal } from './potGeometry';

export interface OrnamentMeshHandle {
  id: OrnamentId;
  group: THREE.Group;
  visual: THREE.Group;
  hitProxy: THREE.Mesh;
  hoverRing: THREE.Mesh;
  popScale: { current: number; target: number };
  update: (elapsed: number) => void;
  dispose: () => void;
}

const _pos = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);

/**
 * Curves an ornament's local z backward slightly so wide pieces wrap flush
 * around the curved stoneware pot wall (mean radius ~0.59).
 */
function hugPotZ(x: number, radius = 0.59): number {
  return -(x * x) / (2 * radius);
}

export function positionOrnamentOnPot(
  group: THREE.Group,
  theta: number,
  y: number,
  stackOffset = 0,
): void {
  getPotSurfacePointAndNormal(theta, y, _pos, _norm);
  group.position.copy(_pos).addScaledVector(_norm, stackOffset);
  _quat.setFromUnitVectors(_zAxis, _norm);
  group.quaternion.copy(_quat);
}

function createButterflyWingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(36, 128, 12, 128, 128, 195);
  grad.addColorStop(0.0, 'rgba(255, 245, 250, 0.96)');
  grad.addColorStop(0.32, 'rgba(248, 206, 232, 0.92)');
  grad.addColorStop(0.68, 'rgba(226, 178, 242, 0.88)');
  grad.addColorStop(0.9, 'rgba(204, 152, 224, 0.92)');
  grad.addColorStop(1.0, 'rgba(244, 212, 190, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate translucent pearl scale shimmer bands
  ctx.strokeStyle = 'rgba(255, 250, 255, 0.42)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(16, 128);
    const angle = -0.95 + i * 0.24;
    ctx.quadraticCurveTo(
      115,
      128 + Math.sin(angle) * 95,
      238,
      128 + Math.sin(angle) * 140,
    );
    ctx.stroke();
  }

  // Soft pearlescent eye-spots near outer margin
  const spots = [
    [192, 68, 12],
    [206, 98, 9],
    [190, 174, 11],
  ];
  for (const [sx, sy, sr] of spots) {
    const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
    sg.addColorStop(0, 'rgba(255,252,255,0.95)');
    sg.addColorStop(0.55, 'rgba(255,208,232,0.55)');
    sg.addColorStop(1, 'rgba(255,208,232,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarGlowTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0.0, 'rgba(255,252,254,0.95)');
  grad.addColorStop(0.28, 'rgba(255,196,225,0.65)');
  grad.addColorStop(0.6, 'rgba(244,185,120,0.22)');
  grad.addColorStop(1.0, 'rgba(244,185,120,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedGoldMaterial(color = 0xe8c796, roughness = 0.24): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.94,
    roughness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
  });
}

function createPearlMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xfbf4f6,
    metalness: 0.08,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.85,
    iridescenceIOR: 1.38,
    emissive: 0x4b2f3f,
    emissiveIntensity: 0.14,
  });
}

/**
 * 1. İnci Dizisi — Graduated 7-pearl freshwater festoon draped along fine 18k rose-gold wire
 * with sculpted lotus end-caps & swaying pear-drop pearl pendant.
 */
function buildPearlFestoon(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; animate: (t: number) => void } {
  const g = new THREE.Group();

  const roseGold = createBrushedGoldMaterial(0xe6be9e, 0.22);
  const pearlMat = createPearlMaterial();
  materials.push(roseGold, pearlMat);

  // Curved catenary wire hugging the curved pot surface
  const curvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = THREE.MathUtils.lerp(-0.125, 0.125, t);
    const u = t * 2 - 1;
    const y = 0.036 - (1 - u * u) * 0.056;
    curvePts.push(new THREE.Vector3(x, y, hugPotZ(x) + 0.012));
  }
  const strandCurve = new THREE.CatmullRomCurve3(curvePts);
  const wireGeo = new THREE.TubeGeometry(strandCurve, 40, 0.0042, 8, false);
  geometries.push(wireGeo);
  const wire = new THREE.Mesh(wireGeo, roseGold);
  wire.castShadow = true;
  g.add(wire);

  // Secondary whisper-thin upper gold chain arc
  const upperPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = THREE.MathUtils.lerp(-0.122, 0.122, t);
    const u = t * 2 - 1;
    const y = 0.036 - (1 - u * u) * 0.030;
    upperPts.push(new THREE.Vector3(x, y, hugPotZ(x) + 0.010));
  }
  const upperGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperPts), 32, 0.0024, 6, false);
  geometries.push(upperGeo);
  g.add(new THREE.Mesh(upperGeo, roseGold));

  // Sculpted lotus/acorn end-caps mounted flush at left & right anchors
  const capGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.014, 16);
  capGeo.rotateX(Math.PI / 2);
  const pinRingGeo = new THREE.TorusGeometry(0.014, 0.0032, 8, 24);
  geometries.push(capGeo, pinRingGeo);

  for (const side of [-1, 1]) {
    const x = side * 0.124;
    const anchor = new THREE.Group();
    anchor.position.set(x, 0.036, hugPotZ(x) + 0.008);
    anchor.rotation.y = side * -0.18;
    const cap = new THREE.Mesh(capGeo, roseGold);
    const ring = new THREE.Mesh(pinRingGeo, roseGold);
    ring.position.z = 0.006;
    const tinyBeadGeo = new THREE.SphereGeometry(0.009, 14, 12);
    geometries.push(tinyBeadGeo);
    const bead = new THREE.Mesh(tinyBeadGeo, pearlMat);
    bead.position.z = 0.014;
    anchor.add(cap, ring, bead);
    g.add(anchor);
  }

  // 7 graduated nacre pearls nestled along the catenary strand
  const beadGeo = new THREE.SphereGeometry(1, 24, 18);
  const spacerGeo = new THREE.TorusGeometry(0.008, 0.0024, 8, 18);
  geometries.push(beadGeo, spacerGeo);

  const beadSpecs: Array<[number, number]> = [
    [0.14, 0.013],
    [0.26, 0.017],
    [0.38, 0.021],
    [0.50, 0.026],
    [0.62, 0.021],
    [0.74, 0.017],
    [0.86, 0.013],
  ];

  for (const [t, r] of beadSpecs) {
    const p = strandCurve.getPointAt(t);
    const pearl = new THREE.Mesh(beadGeo, pearlMat);
    pearl.position.set(p.x, p.y, p.z + r * 0.45);
    pearl.scale.set(r, r, r * 0.92);
    pearl.castShadow = true;
    g.add(pearl);

    if (t > 0.2 && t < 0.8) {
      const collar = new THREE.Mesh(spacerGeo, roseGold);
      collar.position.set(p.x, p.y, p.z + 0.002);
      collar.scale.setScalar(r / 0.018);
      g.add(collar);
    }
  }

  // Hanging pear-drop pearl charm gently swinging beneath the center pearl
  const dropGroup = new THREE.Group();
  dropGroup.position.set(0, -0.044, 0.022);
  const stemGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.022, 8);
  const bailGeo = new THREE.ConeGeometry(0.009, 0.012, 12);
  geometries.push(stemGeo, bailGeo);
  const stem = new THREE.Mesh(stemGeo, roseGold);
  stem.position.y = -0.008;
  const bail = new THREE.Mesh(bailGeo, roseGold);
  bail.position.y = -0.018;
  const drop = new THREE.Mesh(beadGeo, pearlMat);
  drop.position.y = -0.036;
  drop.scale.set(0.014, 0.020, 0.013);
  drop.castShadow = true;
  dropGroup.add(stem, bail, drop);
  g.add(dropGroup);

  return {
    group: g,
    animate: (t: number) => {
      pearlMat.emissiveIntensity = 0.12 + Math.sin(t * 2.0) * 0.06;
      dropGroup.rotation.z = Math.sin(t * 1.45) * 0.08;
    },
  };
}

/**
 * 2. Beyaz ve Pembe Çiçek — Twin miniature porcelain blossom brooch (ivory 6-petal lily
 * + blush-pink cupped companion bud) on a slender brushed-gold stem with emerald leaves.
 */
function buildPorcelainTwinBlossom(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; animate: (t: number) => void } {
  const g = new THREE.Group();

  const goldMat = createBrushedGoldMaterial(0xeac98b, 0.24);
  const whitePorcelain = new THREE.MeshPhysicalMaterial({
    color: 0xfdf8fa,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    emissive: 0x5c424e,
    emissiveIntensity: 0.12,
  });
  const pinkPorcelain = new THREE.MeshPhysicalMaterial({
    color: 0xf7b8d2,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    emissive: 0x6b2848,
    emissiveIntensity: 0.16,
  });
  const emeraldMat = new THREE.MeshPhysicalMaterial({
    color: 0x3f6e49,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
  });
  const pearlMat = createPearlMaterial();
  materials.push(goldMat, whitePorcelain, pinkPorcelain, emeraldMat, pearlMat);

  // Delicate curved gold botanical stem hugging pot wall
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, -0.055, hugPotZ(-0.075) + 0.008),
    new THREE.Vector3(-0.024, -0.012, hugPotZ(-0.024) + 0.013),
    new THREE.Vector3(0.032, 0.024, hugPotZ(0.032) + 0.015),
    new THREE.Vector3(0.072, 0.044, hugPotZ(0.072) + 0.014),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 24, 0.0048, 8, false);
  geometries.push(stemGeo);
  g.add(new THREE.Mesh(stemGeo, goldMat));

  // Tapered botanical leaf geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.018, 0.016, 0.020, 0.052, 0, 0.072);
  leafShape.bezierCurveTo(-0.020, 0.052, -0.018, 0.016, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geometries.push(leafGeo);

  const l1 = new THREE.Mesh(leafGeo, emeraldMat);
  l1.position.set(-0.025, -0.012, 0.011);
  l1.rotation.set(-0.18, 0.14, 1.98);
  l1.scale.setScalar(0.92);
  const l2 = new THREE.Mesh(leafGeo, emeraldMat);
  l2.position.set(0.012, 0.012, 0.011);
  l2.rotation.set(-0.15, -0.1, -0.95);
  l2.scale.setScalar(0.76);
  const l3 = new THREE.Mesh(leafGeo, emeraldMat);
  l3.position.set(-0.048, -0.032, 0.010);
  l3.rotation.set(-0.12, 0.12, -2.55);
  l3.scale.setScalar(0.68);
  g.add(l1, l2, l3);

  // Sculpted graceful lily-like porcelain petal
  const pShape = new THREE.Shape();
  pShape.moveTo(0, 0);
  pShape.bezierCurveTo(0.021, 0.016, 0.024, 0.052, 0, 0.068);
  pShape.bezierCurveTo(-0.024, 0.052, -0.021, 0.016, 0, 0);
  const pGeo = new THREE.ExtrudeGeometry(pShape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 18,
  });
  geometries.push(pGeo);

  // Hero ivory-white 6-petal flower
  const heroFlower = new THREE.Group();
  heroFlower.position.set(-0.022, 0.012, 0.016);
  heroFlower.rotation.set(0.06, 0.08, 0.15);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const isInner = i % 2 === 1;
    const piv = new THREE.Group();
    piv.rotation.z = a;
    const p = new THREE.Mesh(pGeo, whitePorcelain);
    p.position.set(0, 0.006, isInner ? 0.008 : 0.003);
    p.rotation.x = isInner ? -0.34 : -0.22;
    p.scale.set(isInner ? 0.92 : 0.78, isInner ? 1.0 : 0.94, 1);
    p.castShadow = true;
    piv.add(p);
    heroFlower.add(piv);
  }
  const coreGeo = new THREE.SphereGeometry(0.012, 16, 14);
  const dotGeo = new THREE.SphereGeometry(0.0046, 10, 8);
  geometries.push(coreGeo, dotGeo);
  const hCore = new THREE.Mesh(coreGeo, pearlMat);
  hCore.position.z = 0.024;
  heroFlower.add(hCore);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const d = new THREE.Mesh(dotGeo, goldMat);
    d.position.set(Math.cos(a) * 0.018, Math.sin(a) * 0.018, 0.028);
    heroFlower.add(d);
  }
  g.add(heroFlower);

  // Companion blush-pink smaller 5-petal porcelain flower
  const pinkFlower = new THREE.Group();
  pinkFlower.position.set(0.060, 0.036, hugPotZ(0.060) + 0.018);
  pinkFlower.rotation.set(0.08, -0.14, -0.24);
  pinkFlower.scale.setScalar(0.68);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const piv = new THREE.Group();
    piv.rotation.z = a;
    const p = new THREE.Mesh(pGeo, pinkPorcelain);
    p.position.set(0, 0.005, 0.004);
    p.rotation.x = -0.36;
    p.castShadow = true;
    piv.add(p);
    pinkFlower.add(piv);
  }
  const pCore = new THREE.Mesh(coreGeo, goldMat);
  pCore.position.z = 0.022;
  pinkFlower.add(pCore);
  g.add(pinkFlower);

  return {
    group: g,
    animate: (t: number) => {
      heroFlower.rotation.z = 0.15 + Math.sin(t * 0.85) * 0.045;
      pinkFlower.rotation.z = -0.24 + Math.cos(t * 1.05) * 0.06;
    },
  };
}

/**
 * 3. Kristal Taşlar — Faceted hexagonal rose-quartz & diamond-clear crystal cluster
 * cradled by delicate champagne-gold claw prongs with soft internal prismatic glow.
 */
function buildCrystalCluster(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; animate: (t: number) => void } {
  const g = new THREE.Group();

  const goldMat = createBrushedGoldMaterial(0xe6c89e, 0.2);
  const roseCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfac8de,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.90,
    emissive: 0xc24880,
    emissiveIntensity: 0.28,
    flatShading: true,
  });
  const clearCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f8ff,
    roughness: 0.06,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.88,
    emissive: 0x9ab4e8,
    emissiveIntensity: 0.18,
    flatShading: true,
  });
  materials.push(goldMat, roseCrystalMat, clearCrystalMat);

  // Delicate open filigree gallery base flush on pot
  const baseRingGeo = new THREE.TorusGeometry(0.056, 0.006, 10, 32);
  const innerDiscGeo = new THREE.CylinderGeometry(0.044, 0.050, 0.010, 6);
  innerDiscGeo.rotateX(Math.PI / 2);
  geometries.push(baseRingGeo, innerDiscGeo);

  const baseRing = new THREE.Mesh(baseRingGeo, goldMat);
  baseRing.position.z = 0.008;
  const innerDisc = new THREE.Mesh(innerDiscGeo, goldMat);
  innerDisc.position.z = 0.005;
  g.add(baseRing, innerDisc);

  // Sculpted champagne-gold claw prongs framing the cluster
  const prongGeo = new THREE.CylinderGeometry(0.0032, 0.005, 0.044, 6);
  geometries.push(prongGeo);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    const prong = new THREE.Mesh(prongGeo, goldMat);
    prong.position.set(Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0.022);
    prong.rotation.x = Math.PI / 2 - 0.18;
    prong.rotation.z = -a + Math.PI / 2;
    g.add(prong);
  }

  // Authentic sharp-terminated hexagonal quartz crystal prism
  const makeQuartzCrystal = (
    r: number,
    shaftLen: number,
    tipLen: number,
    mat: THREE.Material,
  ) => {
    const cGroup = new THREE.Group();
    const shaftGeo = new THREE.CylinderGeometry(r, r * 0.94, shaftLen, 6);
    shaftGeo.rotateX(Math.PI / 2);
    shaftGeo.translate(0, 0, shaftLen * 0.5);
    const tipGeo = new THREE.ConeGeometry(r, tipLen, 6);
    tipGeo.rotateX(Math.PI / 2);
    tipGeo.translate(0, 0, shaftLen + tipLen * 0.5);
    geometries.push(shaftGeo, tipGeo);

    const shaft = new THREE.Mesh(shaftGeo, mat);
    const tip = new THREE.Mesh(tipGeo, mat);
    shaft.castShadow = true;
    tip.castShadow = true;
    cGroup.add(shaft, tip);
    return cGroup;
  };

  const cMain = makeQuartzCrystal(0.022, 0.070, 0.036, roseCrystalMat);
  cMain.position.set(0.0, 0.008, 0.008);
  cMain.rotation.set(-0.18, 0.06, 0.05);

  const cLeft = makeQuartzCrystal(0.017, 0.052, 0.028, clearCrystalMat);
  cLeft.position.set(-0.028, -0.008, 0.008);
  cLeft.rotation.set(0.14, -0.34, 0.42);

  const cRight = makeQuartzCrystal(0.016, 0.048, 0.026, roseCrystalMat);
  cRight.position.set(0.030, -0.006, 0.008);
  cRight.rotation.set(0.12, 0.36, -0.38);

  const cTopL = makeQuartzCrystal(0.013, 0.038, 0.022, roseCrystalMat);
  cTopL.position.set(-0.014, 0.034, 0.008);
  cTopL.rotation.set(-0.32, -0.18, 0.24);

  const cTopR = makeQuartzCrystal(0.012, 0.034, 0.020, clearCrystalMat);
  cTopR.position.set(0.018, 0.030, 0.008);
  cTopR.rotation.set(-0.26, 0.24, -0.22);

  g.add(cMain, cLeft, cRight, cTopL, cTopR);

  return {
    group: g,
    animate: (t: number) => {
      roseCrystalMat.emissiveIntensity = 0.22 + Math.pow(Math.sin(t * 1.75) * 0.5 + 0.5, 2) * 0.28;
      clearCrystalMat.emissiveIntensity = 0.14 + Math.pow(Math.cos(t * 2.15) * 0.5 + 0.5, 2) * 0.22;
    },
  };
}

/**
 * 4. Altın Sarmaşık ve Kurdele — Sweeping brushed 18k gold vine with 3 sculpted beveled
 * leaflets tied with a slender champagne-rose satin silk ribbon.
 */
function buildGoldVineRibbon(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): { group: THREE.Group; animate: (t: number) => void } {
  const g = new THREE.Group();

  const goldMat = createBrushedGoldMaterial(0xeec97d, 0.26);
  const satinMat = new THREE.MeshPhysicalMaterial({
    color: 0xe398b6,
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
    emissive: 0x4b1d30,
    emissiveIntensity: 0.14,
  });
  const pearlMat = createPearlMaterial();
  materials.push(goldMat, satinMat, pearlMat);

  // Sweeping S-curved gold vine hugging the curved pot surface
  const vinePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const x = THREE.MathUtils.lerp(-0.125, 0.125, t);
    const y = Math.sin(t * Math.PI * 1.45 - 0.5) * 0.038;
    vinePts.push(new THREE.Vector3(x, y, hugPotZ(x) + 0.011));
  }
  const vineCurve = new THREE.CatmullRomCurve3(vinePts);
  const vineGeo = new THREE.TubeGeometry(vineCurve, 40, 0.0052, 8, false);
  geometries.push(vineGeo);
  g.add(new THREE.Mesh(vineGeo, goldMat));

  // Delicate curling gold tendril accents at each end
  const tendrilL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.118, -0.015, hugPotZ(-0.118) + 0.012),
    new THREE.Vector3(-0.145, 0.012, hugPotZ(-0.145) + 0.014),
    new THREE.Vector3(-0.132, 0.034, hugPotZ(-0.132) + 0.015),
  ]);
  const tendrilR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.118, 0.034, hugPotZ(0.118) + 0.012),
    new THREE.Vector3(0.142, 0.006, hugPotZ(0.142) + 0.014),
    new THREE.Vector3(0.126, -0.018, hugPotZ(0.126) + 0.015),
  ]);
  const tLGeo = new THREE.TubeGeometry(tendrilL, 14, 0.0026, 6, false);
  const tRGeo = new THREE.TubeGeometry(tendrilR, 14, 0.0026, 6, false);
  geometries.push(tLGeo, tRGeo);
  g.add(new THREE.Mesh(tLGeo, goldMat), new THREE.Mesh(tRGeo, goldMat));

  // Sculpted beveled gold leaf geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.022, 0.018, 0.022, 0.056, 0, 0.076);
  leafShape.bezierCurveTo(-0.022, 0.056, -0.022, 0.018, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.0045,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geometries.push(leafGeo);

  const leafSpots: Array<[number, number, number]> = [
    [0.24, 0.65, 0.85],
    [0.54, -2.55, 0.96],
    [0.78, -0.45, 0.82],
  ];
  for (const [t, rz, sc] of leafSpots) {
    const p = vineCurve.getPointAt(t);
    const leaf = new THREE.Mesh(leafGeo, goldMat);
    leaf.position.set(p.x, p.y, p.z + 0.003);
    leaf.rotation.set(-0.18, 0.0, rz);
    leaf.scale.setScalar(sc);
    leaf.castShadow = true;
    g.add(leaf);
  }

  // Tiny freshwater pearl berries along the gold vine
  const berryGeo = new THREE.SphereGeometry(0.009, 14, 12);
  geometries.push(berryGeo);
  for (const [t, dy] of [[0.34, 0.022], [0.68, -0.022]]) {
    const p = vineCurve.getPointAt(t);
    const b = new THREE.Mesh(berryGeo, pearlMat);
    b.position.set(p.x, p.y + dy * 0.6, p.z + 0.011);
    g.add(b);
  }

  // Delicate slender dusty-rose silk ribbon bow wrapped around vine center
  const bow = new THREE.Group();
  bow.position.set(0.0, 0.004, 0.018);

  const loopGeo = new THREE.TorusGeometry(0.032, 0.0095, 12, 26);
  loopGeo.scale(1.38, 0.72, 0.56);
  geometries.push(loopGeo);

  const leftLoop = new THREE.Mesh(loopGeo, satinMat);
  leftLoop.position.set(-0.038, 0.016, 0.008);
  leftLoop.rotation.set(0.18, 0.24, 0.28);
  leftLoop.castShadow = true;

  const rightLoop = new THREE.Mesh(loopGeo, satinMat);
  rightLoop.position.set(0.038, 0.016, 0.008);
  rightLoop.rotation.set(0.18, -0.24, -0.28);
  rightLoop.castShadow = true;

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.018, 0);
  tailShape.lineTo(0.026, -0.068);
  tailShape.lineTo(0.011, -0.054);
  tailShape.lineTo(-0.002, -0.072);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.0045,
    bevelEnabled: true,
    bevelThickness: 0.0016,
    bevelSize: 0.0012,
    bevelSegments: 2,
  });
  geometries.push(tailGeo);

  const tailsGroup = new THREE.Group();
  const leftTail = new THREE.Mesh(tailGeo, satinMat);
  leftTail.position.set(-0.012, 0.002, 0.002);
  leftTail.rotation.set(-0.08, 0.12, -0.36);
  leftTail.scale.x = -1;
  const rightTail = new THREE.Mesh(tailGeo, satinMat);
  rightTail.position.set(0.012, 0.002, 0.002);
  rightTail.rotation.set(-0.08, -0.12, 0.36);
  tailsGroup.add(leftTail, rightTail);

  const knotGeo = new THREE.CapsuleGeometry(0.011, 0.016, 6, 12);
  geometries.push(knotGeo);
  const knot = new THREE.Mesh(knotGeo, satinMat);
  knot.position.set(0, 0.008, 0.014);
  bow.add(leftLoop, rightLoop, tailsGroup, knot);
  g.add(bow);

  return {
    group: g,
    animate: (t: number) => {
      tailsGroup.rotation.z = Math.sin(t * 1.4) * 0.055;
    },
  };
}

/**
 * 5. Zarif Kelebek — Articulated fine-jewelry butterfly with separate translucent opalescent
 * forewings & scalloped hindwings traced in rose-gold filigree veins, segmented silver body,
 * curled beaded antennae, and slow natural resting wing-flutter animation.
 */
function buildFiligreeButterfly(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
): { group: THREE.Group; animate: (t: number) => void } {
  const g = new THREE.Group();

  const wingTex = createButterflyWingTexture();
  textures.push(wingTex);

  const roseGold = createBrushedGoldMaterial(0xe9c4a2, 0.2);
  const silverMat = createBrushedGoldMaterial(0xe8ebf2, 0.18);
  const wingMat = new THREE.MeshPhysicalMaterial({
    map: wingTex,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.9,
    iridescenceIOR: 1.42,
    transparent: true,
    opacity: 0.92,
    emissive: 0x8f56a8,
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  materials.push(roseGold, silverMat, wingMat);

  // Separate elegant forewing shape
  const foreShape = new THREE.Shape();
  foreShape.moveTo(0, 0.008);
  foreShape.bezierCurveTo(0.022, 0.062, 0.098, 0.088, 0.104, 0.036);
  foreShape.bezierCurveTo(0.108, 0.002, 0.072, -0.012, 0.012, -0.004);
  foreShape.closePath();

  const foreGeo = new THREE.ExtrudeGeometry(foreShape, {
    depth: 0.0028,
    bevelEnabled: true,
    bevelThickness: 0.0014,
    bevelSize: 0.0012,
    bevelSegments: 2,
    curveSegments: 24,
  });

  // Scalloped hindwing shape
  const hindShape = new THREE.Shape();
  hindShape.moveTo(0, -0.004);
  hindShape.bezierCurveTo(0.044, -0.008, 0.072, -0.030, 0.062, -0.060);
  hindShape.bezierCurveTo(0.052, -0.086, 0.018, -0.092, 0.008, -0.072);
  hindShape.bezierCurveTo(0.002, -0.052, 0.0, -0.024, 0, -0.004);
  hindShape.closePath();

  const hindGeo = new THREE.ExtrudeGeometry(hindShape, {
    depth: 0.0024,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.001,
    bevelSegments: 2,
    curveSegments: 22,
  });

  // Fine rose-gold filigree vein curves tracing each wing
  const fEdgePts = foreShape.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0.0038));
  const fEdgeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fEdgePts, true), 30, 0.0019, 6, true);
  const fVein1Geo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.004, 0.008, 0.004),
      new THREE.Vector3(0.046, 0.036, 0.0045),
      new THREE.Vector3(0.094, 0.044, 0.004),
    ]),
    14,
    0.0014,
    6,
    false,
  );
  const fVein2Geo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.004, 0.004, 0.004),
      new THREE.Vector3(0.042, 0.018, 0.0045),
      new THREE.Vector3(0.086, 0.014, 0.004),
    ]),
    14,
    0.0012,
    6,
    false,
  );
  const hEdgePts = hindShape.getPoints(22).map((p) => new THREE.Vector3(p.x, p.y, 0.0034));
  const hEdgeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hEdgePts, true), 26, 0.0017, 6, true);
  geometries.push(foreGeo, hindGeo, fEdgeGeo, fVein1Geo, fVein2Geo, hEdgeGeo);

  const buildWingSide = (sign: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.007, 0.0, 0.018);

    const holder = new THREE.Group();
    holder.scale.x = sign;
    const fore = new THREE.Mesh(foreGeo, wingMat);
    const hind = new THREE.Mesh(hindGeo, wingMat);
    fore.castShadow = true;
    hind.castShadow = true;
    holder.add(
      fore,
      hind,
      new THREE.Mesh(fEdgeGeo, roseGold),
      new THREE.Mesh(fVein1Geo, roseGold),
      new THREE.Mesh(fVein2Geo, roseGold),
      new THREE.Mesh(hEdgeGeo, roseGold),
    );
    pivot.add(holder);
    return pivot;
  };

  const rightPivot = buildWingSide(1);
  const leftPivot = buildWingSide(-1);

  // Segmented slender silver-gold body (head, thorax, tapered abdomen)
  const headGeo = new THREE.SphereGeometry(0.009, 14, 12);
  const thoraxGeo = new THREE.CapsuleGeometry(0.0085, 0.018, 6, 12);
  const abdGeo = new THREE.CapsuleGeometry(0.0068, 0.044, 6, 12);
  const tipBeadGeo = new THREE.SphereGeometry(0.0036, 10, 8);
  geometries.push(headGeo, thoraxGeo, abdGeo, tipBeadGeo);

  const body = new THREE.Group();
  body.position.z = 0.022;
  const head = new THREE.Mesh(headGeo, silverMat);
  head.position.y = 0.032;
  const thorax = new THREE.Mesh(thoraxGeo, roseGold);
  thorax.position.y = 0.014;
  const abd = new THREE.Mesh(abdGeo, silverMat);
  abd.position.y = -0.022;
  abd.scale.set(0.92, 1.0, 0.86);
  body.add(head, thorax, abd);

  // Graceful curled antennae with beaded gold tips
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.003, 0.038, 0.023),
      new THREE.Vector3(s * 0.014, 0.062, 0.030),
      new THREE.Vector3(s * 0.028, 0.072, 0.034),
      new THREE.Vector3(s * 0.032, 0.066, 0.034),
    ]);
    const aGeo = new THREE.TubeGeometry(curve, 14, 0.0014, 6, false);
    geometries.push(aGeo);
    g.add(new THREE.Mesh(aGeo, roseGold));
    const tip = new THREE.Mesh(tipBeadGeo, roseGold);
    tip.position.set(s * 0.032, 0.066, 0.034);
    g.add(tip);
  }

  g.add(rightPivot, leftPivot, body);

  return {
    group: g,
    animate: (t: number) => {
      const flutter = 0.30 + Math.pow(Math.sin(t * 2.55) * 0.5 + 0.5, 1.75) * 0.56;
      rightPivot.rotation.y = -flutter;
      leftPivot.rotation.y = flutter;
      wingMat.emissiveIntensity = 0.18 + Math.sin(t * 2.2) * 0.08;
    },
  };
}

/**
 * 6. Işıklı Yıldız — Sculpted antique 18k gold compass-rose starburst medallion with
 * elongated beveled 4-point principal rays, recessed filigree halo, micro-pearl compass nodes,
 * and glowing opal-pink star cabochon core.
 */
function buildStarburstMedallion(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
): { group: THREE.Group; animate: (t: number) => void } {
  const g = new THREE.Group();

  const glowTex = createStarGlowTexture();
  textures.push(glowTex);

  const goldMat = createBrushedGoldMaterial(0xf0c978, 0.2);
  const opalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff0f7,
    roughness: 0.06,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.9,
    emissive: 0xff82bf,
    emissiveIntensity: 0.58,
  });
  const pearlMat = createPearlMaterial();
  materials.push(goldMat, opalMat, pearlMat);

  // Double recessed filigree halo rings
  const outerHaloGeo = new THREE.TorusGeometry(0.066, 0.0046, 10, 42);
  const innerHaloGeo = new THREE.TorusGeometry(0.044, 0.003, 8, 36);
  geometries.push(outerHaloGeo, innerHaloGeo);
  const outerHalo = new THREE.Mesh(outerHaloGeo, goldMat);
  outerHalo.position.z = 0.008;
  const innerHalo = new THREE.Mesh(innerHaloGeo, goldMat);
  innerHalo.position.z = 0.011;
  g.add(outerHalo, innerHalo);

  // 8 micro-pearl compass nodes perched on the halo ring
  const nodeGeo = new THREE.SphereGeometry(0.0068, 12, 10);
  geometries.push(nodeGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const node = new THREE.Mesh(nodeGeo, i % 2 === 0 ? goldMat : pearlMat);
    node.position.set(Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0.013);
    g.add(node);
  }

  // Sculpted compass-rose starburst rays
  const makeStarGeo = (points: number, rOuter: number, rInner: number, depth: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? rOuter : rInner;
      if (i === 0) s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    geo.center();
    geometries.push(geo);
    return geo;
  };

  const secondaryRays = new THREE.Mesh(makeStarGeo(4, 0.060, 0.014, 0.008), goldMat);
  secondaryRays.position.z = 0.012;
  secondaryRays.rotation.z = Math.PI / 4;
  secondaryRays.castShadow = true;

  const principalRays = new THREE.Mesh(makeStarGeo(4, 0.092, 0.017, 0.012), goldMat);
  principalRays.position.z = 0.018;
  principalRays.castShadow = true;

  // Sculpted cabochon bezel & glowing opal-pink star core
  const bezelGeo = new THREE.TorusGeometry(0.020, 0.004, 10, 24);
  const gemGeo = new THREE.OctahedronGeometry(0.019, 2);
  geometries.push(bezelGeo, gemGeo);
  const bezel = new THREE.Mesh(bezelGeo, goldMat);
  bezel.position.z = 0.024;
  const gem = new THREE.Mesh(gemGeo, opalMat);
  gem.position.z = 0.028;
  gem.scale.set(1, 1, 0.72);

  // Subtle luminous ambient aura behind the star core
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffcce4,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  materials.push(spriteMat);
  const aura = new THREE.Sprite(spriteMat);
  aura.position.z = 0.026;
  aura.scale.setScalar(0.18);

  g.add(secondaryRays, principalRays, bezel, gem, aura);

  return {
    group: g,
    animate: (t: number) => {
      secondaryRays.rotation.z = Math.PI / 4 + Math.sin(t * 0.72) * 0.14;
      const pulse = Math.sin(t * 2.4) * 0.5 + 0.5;
      opalMat.emissiveIntensity = 0.44 + pulse * 0.44;
      spriteMat.opacity = 0.34 + pulse * 0.28;
    },
  };
}

export function createOrnamentMesh(id: OrnamentId): OrnamentMeshHandle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const group = new THREE.Group();
  group.name = `Ornament_${id}`;
  group.userData = { ornamentId: id };

  let built: { group: THREE.Group; animate: (t: number) => void };
  switch (id) {
    case 'o1_pearl':
      built = buildPearlFestoon(geometries, materials);
      break;
    case 'o2_crescent':
      built = buildPorcelainTwinBlossom(geometries, materials);
      break;
    case 'o3_quartz':
      built = buildCrystalCluster(geometries, materials);
      break;
    case 'o4_leaf':
      built = buildGoldVineRibbon(geometries, materials);
      break;
    case 'o5_wing':
      built = buildFiligreeButterfly(geometries, materials, textures);
      break;
    case 'o6_star':
      built = buildStarburstMedallion(geometries, materials, textures);
      break;
  }

  const visual = built.group;
  group.add(visual);

  const ringGeo = new THREE.RingGeometry(0.105, 0.118, 40);
  geometries.push(ringGeo);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffc6df,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materials.push(ringMat);
  const hoverRing = new THREE.Mesh(ringGeo, ringMat);
  hoverRing.position.z = 0.008;
  group.add(hoverRing);

  const proxyGeo = new THREE.SphereGeometry(0.135, 10, 10);
  geometries.push(proxyGeo);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  materials.push(proxyMat);
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.z = 0.028;
  hitProxy.userData = { ornamentId: id, isOrnamentHit: true };
  hitProxy.layers.enable(1);
  group.add(hitProxy);

  return {
    id,
    group,
    visual,
    hitProxy,
    hoverRing,
    popScale: { current: 1, target: 1 },
    update: (elapsed: number) => built.animate(elapsed),
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
