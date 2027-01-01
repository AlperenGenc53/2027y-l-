import * as THREE from 'three';
import { SOIL_SURFACE_Y } from './potGeometry';

/**
 * Shared GLSL displacement math so BOTH solid lily tepals AND their glowing
 * mathematical contour filaments deform identically from tightly closed ribbed bud
 * to gracefully recurved open *Lilium* star-trumpet blossom.
 */
const TEPAL_DEFORM_GLSL = /* glsl */ `
vec3 computeLilyTepalPos(vec2 uv, float isInner, float unfurl, float seed, float time, out float midribGlow) {
  float u = uv.x * 2.0 - 1.0; // -1..1 across petal width
  float absU = abs(u);
  float v = uv.y;             // 0..1 base claw to pointed tip

  // Authentic Lilium width curve: slender base claw -> generous curving body -> acuminate tip
  float baseWidth = mix(0.112, 0.146, isInner);
  float envWidth = sin(pow(v, 0.66) * 3.14159265) * baseWidth;
  // Closed buds hold snug overlapping ribs; open petals widen gracefully
  float budWidthScale = mix(0.62, 1.0, smoothstep(0.0, 0.85, unfurl));
  float width = envWidth * budWidthScale;
  float tipTaper = 1.0 - smoothstep(0.76, 1.0, v);
  width *= (0.38 + 0.62 * pow(tipTaper, 0.72));

  // Total petal length: plump buds -> dramatic full open lily trumpet
  float petalLen = mix(0.42, 0.56, isInner) * mix(0.72, 1.0, smoothstep(0.0, 0.9, unfurl));

  // Layered opening curve: inner petals trail slightly behind outer sepals
  float effectiveUnfurl = clamp(unfurl - isInner * 0.08 * (1.0 - unfurl), 0.0, 1.0);
  float smoothOpen = smoothstep(0.0, 1.0, effectiveUnfurl);

  // CLOSED BUD: plump ribbed teardrop profile enclosing center snugly
  float budRadius = sin(pow(v, 0.72) * 3.14159265) * mix(0.098, 0.074, isInner) + 0.006 * (1.0 - v);
  // Subtle outward keel ridge along closed bud midrib
  budRadius += exp(-absU * 10.0) * 0.012 * sin(v * 3.14159265);
  float budZ = v * petalLen;

  // OPEN LILY: graceful trumpet throat flaring wide and recurving softly at the tip
  float flareAngle = mix(0.40, 0.34, isInner) + pow(v, 1.02) * mix(0.76, 0.68, isInner);
  float recurve = pow(smoothstep(0.48, 1.0, v), 1.85) * mix(0.64, 0.54, isInner);
  float theta = flareAngle + recurve;

  float s = v * petalLen;
  float openR = sin(theta * 0.86) * s * 0.96 + 0.022 * (1.0 - v);
  float openZ = cos(theta * 0.68) * s * 0.92 - pow(smoothstep(0.62, 1.0, v), 2.0) * 0.075;

  // Gentle organic living breeze sway
  float breath = sin(time * 0.88 + seed * 6.2831 + v * 1.9) * 0.009 * (0.25 + 0.75 * smoothOpen) * v;
  openR += breath;
  openZ += breath * 0.35;

  float radial = mix(budRadius, openR, smoothOpen);
  float zPos = mix(budZ, openZ, smoothOpen);

  // Transverse petal cupping: spooned throat rolling gently outward toward margins
  float cup = (1.0 - absU * absU) * mix(0.028, -0.026 * smoothstep(0.24, 0.96, v), smoothOpen);
  // Raised sculptural central midrib furrow
  float midrib = exp(-absU * 14.0) * (0.013 * (1.0 - v * 0.35));
  // Subtle organic ruffled margin waves (hallmark of Oriental Lilium petals)
  float ruffleAmp = mix(0.011, 0.023, isInner) * smoothOpen * smoothstep(0.16, 0.66, v) * (1.0 - smoothstep(0.90, 1.0, v));
  float ruffle = (sin(v * 18.0 + seed * 4.3) * 0.7 + sin(v * 29.0 - seed * 2.1) * 0.3) * ruffleAmp * pow(absU, 1.65);

  float localX = u * width;
  float localR = radial + cup + midrib + ruffle;

  // Wrap edges inward snugly while closed as a bud
  float wrapAngle = (1.0 - smoothOpen) * u * mix(0.66, 0.58, isInner) * sin(v * 3.14159265);
  float cosW = cos(wrapAngle);
  float sinW = sin(wrapAngle);

  float finalX = localX * cosW - localR * sinW;
  float finalY = localR * cosW + localX * sinW * 0.30;

  midribGlow = exp(-absU * 9.0);
  return vec3(finalX, finalY, zPos);
}
`;

function createSoftGlowSprite(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.24, 'rgba(255,226,240,0.82)');
  grad.addColorStop(0.55, 'rgba(255,146,198,0.24)');
  grad.addColorStop(1.0, 'rgba(255,100,170,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rich painterly procedural botanical *Lilium* petal texture (albedo + vein bump height)
 * so petals feel velvety, organic, and translucent — never flat plastic.
 */
function createPetalTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  veinBump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;

  const ac = document.createElement('canvas');
  ac.width = w;
  ac.height = h;
  const ctx = ac.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = w;
  hc.height = h;
  const hCtx = hc.getContext('2d')!;

  // Base alabaster pearl-white petal ground
  ctx.fillStyle = '#fcf6f8';
  ctx.fillRect(0, 0, w, h);

  // Neutral mid-gray height field
  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, w, h);

  // Soft watercolor rose-blush central flame radiating from throat upward
  const flame = ctx.createRadialGradient(w * 0.5, h * 0.68, w * 0.04, w * 0.5, h * 0.52, w * 0.48);
  flame.addColorStop(0.0, 'rgba(218, 72, 130, 0.72)');
  flame.addColorStop(0.32, 'rgba(240, 128, 174, 0.52)');
  flame.addColorStop(0.68, 'rgba(250, 198, 220, 0.24)');
  flame.addColorStop(1.0, 'rgba(252, 246, 248, 0.0)');
  ctx.fillStyle = flame;
  ctx.fillRect(0, 0, w, h);

  // Subtle blush edges along tip & upper margins
  const tipGrad = ctx.createLinearGradient(0, 0, 0, h);
  tipGrad.addColorStop(0.0, 'rgba(246, 212, 226, 0.35)');
  tipGrad.addColorStop(0.25, 'rgba(252, 246, 248, 0.0)');
  tipGrad.addColorStop(0.76, 'rgba(232, 165, 194, 0.14)');
  tipGrad.addColorStop(1.0, 'rgba(136, 172, 98, 0.88)'); // natural pistachio-celadon throat base
  ctx.fillStyle = tipGrad;
  ctx.fillRect(0, 0, w, h);

  // Delicate curved botanical vascular veins running base -> tip
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const xn = t * 2 - 1;
    const distCenter = Math.abs(xn);
    const isMidrib = distCenter < 0.035;

    ctx.beginPath();
    hCtx.beginPath();
    ctx.moveTo(w * (0.5 + xn * 0.18), h);
    hCtx.moveTo(w * (0.5 + xn * 0.18), h);
    ctx.bezierCurveTo(
      w * (0.5 + xn * 0.55),
      h * 0.68,
      w * (0.5 + xn * 0.72),
      h * 0.34,
      w * (0.5 + xn * 0.08),
      0,
    );
    hCtx.bezierCurveTo(
      w * (0.5 + xn * 0.55),
      h * 0.68,
      w * (0.5 + xn * 0.72),
      h * 0.34,
      w * (0.5 + xn * 0.08),
      0,
    );

    if (isMidrib) {
      ctx.strokeStyle = 'rgba(255, 250, 252, 0.75)';
      ctx.lineWidth = 4.5;
      hCtx.strokeStyle = 'rgba(220,220,220,0.85)';
      hCtx.lineWidth = 6.0;
    } else {
      const alpha = (1 - distCenter * 0.6) * 0.18;
      ctx.strokeStyle = `rgba(198, 78, 128, ${alpha})`;
      ctx.lineWidth = 1.6;
      hCtx.strokeStyle = `rgba(168,168,168,${0.35 + (1 - distCenter) * 0.25})`;
      hCtx.lineWidth = 2.0;
    }
    ctx.stroke();
    hCtx.stroke();
  }

  // Hand-scattered authentic lily nectar papillae / speckles near lower center
  let seed = 7719;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 115; i++) {
    const px = w * (0.5 + (rand() - 0.5) * 0.42 * (0.4 + rand() * 0.7));
    const py = h * (0.36 + rand() * 0.46);
    const rx = 1.8 + rand() * 3.8;
    const ry = 2.6 + rand() * 5.2;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((rand() - 0.5) * 0.5);
    ctx.fillStyle = `rgba(148, 30, 74, ${0.38 + rand() * 0.42})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    hCtx.fillStyle = 'rgba(195,195,195,0.5)';
    hCtx.beginPath();
    hCtx.arc(px, py, rx * 0.8, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Fine velvety epidermal cell micro-grain (breaks up flat CG look)
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    hCtx.fillStyle = rand() > 0.5 ? 'rgba(148,148,148,0.18)' : 'rgba(108,108,108,0.18)';
    hCtx.fillRect(x, y, 2, 3);
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAnisotropy;

  const veinBump = new THREE.CanvasTexture(hc);
  veinBump.anisotropy = maxAnisotropy;

  return { albedo, veinBump };
}

function createPollenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a85124';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 3191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(222, 132, 42, ${0.4 + rand() * 0.45})`
        : `rgba(128, 48, 18, ${0.4 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.arc(rand() * 128, rand() * 128, 1 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLeafTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rCtx = rc.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bCtx = bc.getContext('2d')!;

  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0.0, '#1c3a23');
  g.addColorStop(0.4, '#295432');
  g.addColorStop(0.82, '#3a6f40');
  g.addColorStop(1.0, '#50844e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  rCtx.fillStyle = 'rgb(138,138,138)';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, w, h);

  // Subtle organic botanical color mottling
  let seed = 881;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 60; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92, 148, 86, 0.08)' : 'rgba(22, 48, 28, 0.09)';
    ctx.beginPath();
    ctx.ellipse(x, y, 22 + rand() * 30, 50 + rand() * 70, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parallel monocot leaf veins
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const xBase = t * w;
    const isMidrib = Math.abs(t - 0.5) < 0.025;
    ctx.strokeStyle = isMidrib
      ? 'rgba(136, 186, 114, 0.62)'
      : `rgba(88, 142, 86, ${0.16 + Math.abs(t - 0.5) * 0.14})`;
    ctx.lineWidth = isMidrib ? 5.5 : 1.6;
    ctx.beginPath();
    ctx.moveTo(xBase, h);
    ctx.quadraticCurveTo(w * 0.5 + (xBase - w * 0.5) * 1.12, h * 0.5, w * 0.5 + (xBase - w * 0.5) * 0.12, 0);
    ctx.stroke();

    bCtx.strokeStyle = isMidrib ? 'rgb(215,215,215)' : 'rgb(156,156,156)';
    bCtx.lineWidth = isMidrib ? 6 : 2;
    bCtx.beginPath();
    bCtx.moveTo(xBase, h);
    bCtx.quadraticCurveTo(w * 0.5 + (xBase - w * 0.5) * 1.12, h * 0.5, w * 0.5 + (xBase - w * 0.5) * 0.12, 0);
    bCtx.stroke();

    if (isMidrib) {
      rCtx.strokeStyle = 'rgb(104,104,104)';
      rCtx.lineWidth = 5;
      rCtx.beginPath();
      rCtx.moveTo(w * 0.5, h);
      rCtx.lineTo(w * 0.5, 0);
      rCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

function createStemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 512, 0, 0);
  g.addColorStop(0.0, '#253d22');
  g.addColorStop(0.32, '#2f5330');
  g.addColorStop(0.82, '#416f3f');
  g.addColorStop(1.0, '#628e54');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 512);

  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20,38,18,0.16)' : 'rgba(138,182,118,0.10)';
    ctx.fillRect(x, 0, 2, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildLilyLeafGeometry(length = 0.62, maxWidth = 0.145): THREE.BufferGeometry {
  const segU = 10;
  const segV = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const w = Math.sin(Math.pow(v, 0.66) * Math.PI) * maxWidth;
    const archZ = v * length * 0.96;
    const archY = Math.sin(v * Math.PI * 0.78) * length * 0.25 - v * v * length * 0.22;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const xn = u * 2 - 1;
      const x = xn * w * 0.5;
      const vFold = Math.abs(xn) * 0.018 * (1 - v * 0.35);
      const wave = Math.sin(v * 11) * 0.005 * xn * xn * v;
      positions.push(x, archY + vFold + wave, archZ);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTepalGridGeometry(segU = 22, segV = 32): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      positions.push(u - 0.5, 0, v);
      uvs.push(u, v);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.25), 1.4);
  return geo;
}

function buildTepalFilamentGeometry(): THREE.BufferGeometry {
  const uvs: number[] = [];
  const positions: number[] = [];
  const vSamples = 28;
  const uLines = [0.0, 0.16, 0.33, 0.5, 0.67, 0.84, 1.0];

  const pushSeg = (u1: number, v1: number, u2: number, v2: number) => {
    uvs.push(u1, v1, u2, v2);
    positions.push(u1 - 0.5, 0, v1, u2 - 0.5, 0, v2);
  };

  for (const u of uLines) {
    for (let i = 0; i < vSamples; i++) {
      pushSeg(u, i / vSamples, u, (i + 1) / vSamples);
    }
  }

  const vArcs = [0.16, 0.32, 0.48, 0.64, 0.80, 0.93];
  const uSamples = 14;
  for (const v of vArcs) {
    for (let i = 0; i < uSamples; i++) {
      pushSeg(i / uSamples, v, (i + 1) / uSamples, v);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.25), 1.4);
  return geo;
}

function createTepalShaderMaterial(
  isInner: number,
  seed: number,
  albedoMap: THREE.CanvasTexture,
  veinBumpMap: THREE.CanvasTexture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uUnfurl: { value: 0 },
      uForm: { value: 1 },
      uVeinGlow: { value: 0.15 },
      uIsInner: { value: isInner },
      uSeed: { value: seed },
      uAlbedoMap: { value: albedoMap },
      uVeinBump: { value: veinBumpMap },
      uLightDir: { value: new THREE.Vector3(0.55, 0.72, 0.45).normalize() },
      uRimLightDir: { value: new THREE.Vector3(-0.42, 0.55, -0.72).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uUnfurl;
      uniform float uIsInner;
      uniform float uSeed;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying float vMidrib;

      ${TEPAL_DEFORM_GLSL}

      void main() {
        vUv = uv;
        float dummyGlow;
        vec3 p = computeLilyTepalPos(uv, uIsInner, uUnfurl, uSeed, uTime, dummyGlow);
        vMidrib = dummyGlow;

        float eps = 0.015;
        vec2 uvU = clamp(uv + vec2(eps, 0.0), 0.0, 1.0);
        vec2 uvV = clamp(uv + vec2(0.0, eps), 0.0, 1.0);
        float d1; float d2;
        vec3 pU = computeLilyTepalPos(uvU, uIsInner, uUnfurl, uSeed, uTime, d1);
        vec3 pV = computeLilyTepalPos(uvV, uIsInner, uUnfurl, uSeed, uTime, d2);
        vec3 rawN = cross(pU - p, pV - p);
        float nLen = length(rawN);
        vec3 localN = nLen > 1e-6 ? rawN / nLen : vec3(0.0, 1.0, 0.0);

        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        vec3 wn = mat3(modelMatrix) * localN;
        float wnLen = length(wn);
        vNormalWorld = wnLen > 1e-6 ? wn / wnLen : vec3(0.0, 1.0, 0.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uUnfurl;
      uniform float uForm;
      uniform float uVeinGlow;
      uniform float uIsInner;
      uniform float uSeed;
      uniform sampler2D uAlbedoMap;
      uniform sampler2D uVeinBump;
      uniform vec3 uLightDir;
      uniform vec3 uRimLightDir;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying float vMidrib;

      void main() {
        float u = vUv.x * 2.0 - 1.0;
        float absU = abs(u);
        float v = vUv.y;

        // Progressive mathematical formation sweep during Day 4 opening
        float edgeMask = smoothstep(v - 0.08, v + 0.02, uForm * 1.15);
        if (uForm < 0.99 && edgeMask < 0.02) discard;
        if (uForm >= 0.99) edgeMask = 1.0;

        float frontWave = exp(-pow((v - uForm * 1.05) * 8.5, 2.0)) * smoothstep(0.02, 0.25, uForm) * (1.0 - smoothstep(0.92, 1.0, uForm));

        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vWorldPos);
        if (dot(N, V) < 0.0) N = -N;

        // Sample procedural botanical vein bump for natural silky surface relief
        vec2 texUv = vec2(vUv.x, 1.0 - vUv.y);
        float hC = texture2D(uVeinBump, texUv).r;
        float hR = texture2D(uVeinBump, texUv + vec2(0.004, 0.0)).r;
        float hU = texture2D(uVeinBump, texUv + vec2(0.0, 0.004)).r;
        vec3 bumpOff = vec3((hC - hR) * 0.42, (hC - hU) * 0.42, 0.0);
        N = normalize(N + bumpOff * 0.35);

        // Rich painted botanical lily color from procedural texture
        vec3 texAlbedo = texture2D(uAlbedoMap, texUv).rgb;
        // Blend authentic celadon-green bud exterior with open lily ivory-rose bloom
        vec3 budBase = vec3(0.46, 0.62, 0.38);
        vec3 budMid = vec3(0.84, 0.78, 0.76);
        vec3 budTip = vec3(0.92, 0.68, 0.78);
        vec3 budColor = mix(budBase, budMid, smoothstep(0.0, 0.45, v));
        budColor = mix(budColor, budTip, smoothstep(0.42, 0.92, v));
        // Add subtle longitudinal rib shading to closed buds
        budColor *= (0.90 + 0.14 * hC);

        float openMix = smoothstep(0.10, 0.74, uUnfurl);
        vec3 albedo = mix(budColor, texAlbedo, openMix);

        // Natural botanical lighting (velvety wrap diffuse + soft translucent SSS, NO plastic shine!)
        float wrapDiff = clamp((dot(N, uLightDir) + 0.62) / 1.62, 0.0, 1.0);
        float fillDiff = clamp((dot(N, normalize(vec3(-0.6, 0.4, 0.5))) + 0.45) / 1.45, 0.0, 1.0);
        float rimNdotL = max(0.0, dot(N, uRimLightDir));
        float backLight = pow(max(0.0, dot(-uLightDir, V)), 2.2) * (0.28 + openMix * 0.42);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);

        // Very soft broad pearlescent velvet sheen (low amplitude so zero plastic look)
        vec3 H = normalize(uLightDir + V);
        float sheen = pow(max(0.0, dot(N, H)), 14.0) * (0.075 + 0.06 * hC);

        vec3 ambient = vec3(0.36, 0.35, 0.38);
        vec3 litColor = albedo * (ambient + wrapDiff * vec3(0.84, 0.80, 0.77) + fillDiff * vec3(0.24, 0.27, 0.34) + rimNdotL * vec3(0.24, 0.20, 0.28));
        litColor += vec3(1.0, 0.94, 0.97) * sheen;
        // Organic warm-rose subsurface scattering when backlit
        litColor += mix(vec3(0.98, 0.68, 0.80), vec3(1.0, 0.95, 0.97), v) * backLight * 0.55;

        // Luminous mathematical pink & white veins (gentle in resting state, dazzling in Day 4 finale)
        float midVein = exp(-absU * 26.0);
        float veinPhase = absU * 11.5 - v * 7.2 + sin(v * 6.0) * 0.32;
        float lateralVeins = pow(max(0.0, cos(veinPhase * 3.14159265)), 16.0);
        lateralVeins *= smoothstep(0.04, 0.16, absU) * (1.0 - smoothstep(0.86, 1.0, absU)) * (1.0 - smoothstep(0.88, 1.0, v));
        float edgeContour = smoothstep(0.88, 0.99, absU) + smoothstep(0.92, 1.0, v) * 0.55;
        float pulseWave = 0.62 + 0.38 * sin(v * 8.5 - uTime * 2.0 + uSeed * 6.2831);

        vec3 whiteVein = vec3(1.0, 0.98, 1.0);
        vec3 pinkVein = vec3(1.0, 0.44, 0.74);
        vec3 veinColor = mix(pinkVein, whiteVein, midVein * 0.78 + 0.14);

        float veinStrength = (midVein * 1.1 + lateralVeins * 0.72 + edgeContour * 0.6) * pulseWave;
        vec3 emission = veinColor * veinStrength * uVeinGlow;
        emission += vec3(1.0, 0.82, 0.92) * fresnel * (0.08 + uVeinGlow * 0.45);
        emission += mix(vec3(1.0, 0.48, 0.78), vec3(1.0, 1.0, 1.0), 0.5) * frontWave * 1.35;

        vec3 finalColor = litColor + emission;
        float alpha = edgeMask * mix(0.86, 0.99, smoothstep(0.0, 0.45, uForm));

        gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
}

function createFilamentShaderMaterial(
  isInner: number,
  seed: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uUnfurl: { value: 0 },
      uWireProgress: { value: 0 },
      uWireOpacity: { value: 0 },
      uIsInner: { value: isInner },
      uSeed: { value: seed },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uUnfurl;
      uniform float uIsInner;
      uniform float uSeed;

      varying vec2 vUv;
      varying float vMid;

      ${TEPAL_DEFORM_GLSL}

      void main() {
        vUv = uv;
        float mid;
        vec3 p = computeLilyTepalPos(uv, uIsInner, uUnfurl, uSeed, uTime, mid);
        p.y += 0.005 * (1.0 - smoothstep(0.85, 1.0, uv.y));
        vMid = mid;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWireProgress;
      uniform float uWireOpacity;
      uniform float uTime;
      uniform float uSeed;

      varying vec2 vUv;
      varying float vMid;

      void main() {
        float v = vUv.y;
        float drawMask = smoothstep(v - 0.04, v + 0.015, uWireProgress * 1.08);
        float tipSpark = exp(-pow((v - uWireProgress) * 14.0, 2.0)) * step(0.01, uWireProgress) * (1.0 - step(0.99, uWireProgress));

        float shimmer = 0.74 + 0.26 * sin(v * 14.0 - uTime * 3.0 + uSeed * 6.28);
        vec3 colPink = vec3(1.0, 0.46, 0.76);
        vec3 colWhite = vec3(1.0, 0.96, 0.99);
        vec3 col = mix(colPink, colWhite, vMid * 0.65 + v * 0.22 + tipSpark * 0.55);

        float alpha = uWireOpacity * drawMask * (shimmer + tipSpark * 1.25);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.0 + tipSpark * 0.75), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

interface BloomHandle {
  group: THREE.Group;
  pedicelMesh: THREE.Mesh;
  bractMesh: THREE.Mesh;
  tepalMats: THREE.ShaderMaterial[];
  wireMats: THREE.ShaderMaterial[];
  stamenGroup: THREE.Group;
  coreGlow: THREE.Sprite;
  antherMats: THREE.MeshStandardMaterial[];
  phaseOffset: number;
  baseQuat: THREE.Quaternion;
  tier: 'lower' | 'mid' | 'crown';
}

interface BranchClusterHandle {
  pivot: THREE.Group;
  stemT: number;
  appearAtGrowth: number;
  azimuth: number;
}

interface LeafHandle {
  pivot: THREE.Group;
  stemT: number;
  appearAtGrowth: number;
  baseScale: number;
  azimuth: number;
  pitch: number;
}

function buildStemGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusBottom = 0.045,
  radiusTop = 0.021,
  tubularSegments = 48,
  radialSegments = 14,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(radiusBottom, radiusTop, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = -Math.cos(a);
      positions.push(
        p.x + r * (cos * N.x + sin * B.x),
        p.y + r * (cos * N.y + sin * B.y),
        p.z + r * (cos * N.z + sin * B.z),
      );
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class LilyPlant {
  public readonly group = new THREE.Group();
  public readonly leafHitMeshes: THREE.Mesh[] = [];
  public readonly budHitMeshes: THREE.Mesh[] = [];

  private readonly stemCurve: THREE.CatmullRomCurve3;
  private readonly stemMesh: THREE.Mesh;
  private readonly stemMat: THREE.MeshPhysicalMaterial;
  private readonly stemTipNode = new THREE.Group();
  private readonly leaves: LeafHandle[] = [];
  private readonly leafMat: THREE.MeshPhysicalMaterial;
  private readonly lateralBranches: BranchClusterHandle[] = [];
  private readonly blooms: BloomHandle[] = [];
  private readonly crownGlow: THREE.Sprite;
  private readonly particles: THREE.Points;
  private readonly particlePos: Float32Array;
  private readonly particleSeeds: Array<{
    angle: number;
    radius: number;
    yStart: number;
    speed: number;
    phase: number;
  }> = [];

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly glowTex: THREE.CanvasTexture;
  private readonly apexWorldPos = new THREE.Vector3(0, 2.3, 0);

  public currentGrowth = 0.34;
  public targetGrowth = 0.34;
  public currentCrownScale = 0.24;
  public targetCrownScale = 0.24;
  public currentBloom = 0;
  public targetBloom = 0;

  private readonly _tmpPos = new THREE.Vector3();
  private readonly _tmpDir = new THREE.Vector3();
  private readonly _tmpQuat = new THREE.Quaternion();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly fullStemPositions: Float32Array;

  constructor(maxAnisotropy: number) {
    this.group.name = 'SingleStemLilyPlant';
    this.glowTex = createSoftGlowSprite();
    this.disposables.push(this.glowTex);

    // 1. ONE SINGLE ORGANIC MAIN STEM firmly grounded in the center of the pot soil
    this.stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, SOIL_SURFACE_Y - 0.04, 0),
      new THREE.Vector3(-0.018, SOIL_SURFACE_Y + 0.42, 0.016),
      new THREE.Vector3(0.022, SOIL_SURFACE_Y + 0.90, -0.015),
      new THREE.Vector3(-0.008, SOIL_SURFACE_Y + 1.38, 0.016),
      new THREE.Vector3(0.0, SOIL_SURFACE_Y + 1.78, 0.0),
    ]);

    const stemTex = createStemTexture(maxAnisotropy);
    this.disposables.push(stemTex);

    const stemGeo = buildStemGeometry(this.stemCurve, 0.046, 0.022, 48, 14);
    this.fullStemPositions = new Float32Array(stemGeo.attributes.position.array);
    this.disposables.push(stemGeo);

    this.stemMat = new THREE.MeshPhysicalMaterial({
      map: stemTex,
      roughness: 0.56,
      metalness: 0.01,
      clearcoat: 0.16,
      clearcoatRoughness: 0.55,
    });
    this.disposables.push(this.stemMat);

    this.stemMesh = new THREE.Mesh(stemGeo, this.stemMat);
    this.stemMesh.castShadow = true;
    this.stemMesh.receiveShadow = true;
    this.stemMesh.layers.enable(1);
    this.stemMesh.userData = { careTarget: 'leaf' };
    this.group.add(this.stemMesh);
    this.leafHitMeshes.push(this.stemMesh);

    // 2. Spiraled *Lilium* lance leaves along the exact single main stem
    const leafTex = createLeafTextures(maxAnisotropy);
    this.disposables.push(leafTex.map, leafTex.roughnessMap, leafTex.bumpMap);

    const leafGeo = buildLilyLeafGeometry(0.62, 0.148);
    const bractGeo = buildLilyLeafGeometry(0.18, 0.055);
    this.disposables.push(leafGeo, bractGeo);

    this.leafMat = new THREE.MeshPhysicalMaterial({
      map: leafTex.map,
      roughnessMap: leafTex.roughnessMap,
      bumpMap: leafTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.52,
      metalness: 0.01,
      clearcoat: 0.22,
      clearcoatRoughness: 0.48,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x0b2112),
      emissiveIntensity: 0.14,
    });
    this.disposables.push(this.leafMat);

    const goldenAngle = 2.399963229728653;
    const totalLeaves = 24;
    for (let i = 0; i < totalLeaves; i++) {
      const f = i / (totalLeaves - 1);
      // Fill lower & mid stem generously down near soil collar so plant looks full & balanced
      const stemT = THREE.MathUtils.lerp(0.06, 0.87, Math.pow(f, 0.92));
      // First 5 lower leaves appear right on Day 1 sprout!
      const appearAtGrowth =
        i < 5
          ? 0.04 + i * 0.045
          : THREE.MathUtils.lerp(0.24, 0.86, (i - 5) / (totalLeaves - 6));
      const azimuth = i * goldenAngle + 0.35 + Math.sin(i * 1.9) * 0.14;
      // Rich fuller lower/mid leaves tapering gracefully toward the apex
      const lengthProfile =
        f < 0.25
          ? THREE.MathUtils.lerp(0.76, 1.08, f / 0.25)
          : f < 0.72
            ? THREE.MathUtils.lerp(1.08, 0.82, (f - 0.25) / 0.47)
            : THREE.MathUtils.lerp(0.82, 0.48, (f - 0.72) / 0.28);
      const baseScale = lengthProfile * (0.94 + Math.sin(i * 3.7) * 0.09);
      // Graceful outward arching droop on lower leaves -> upright spear leaves higher up
      const pitch = THREE.MathUtils.lerp(0.04, 0.56, f) + Math.cos(i * 2.1) * 0.08;

      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(leafGeo, this.leafMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.x = -pitch;
      // Slight subtle lateral twist so leaves never look robotic or overlap rigidly
      mesh.rotation.z = Math.sin(i * 4.3) * 0.09;
      mesh.layers.enable(1);
      mesh.userData = { careTarget: 'leaf', leafIndex: i };
      pivot.add(mesh);
      pivot.rotation.y = azimuth;

      this.leaves.push({ pivot, stemT, appearAtGrowth, baseScale, azimuth, pitch });
      this.leafHitMeshes.push(mesh);
      this.group.add(pivot);
    }

    // 3. Single Apex Crown carrying 7 pedicels, green bracts, and 7 authentic *Lilium* flowers!
    // CRITICAL: Every bloomGroup stays strictly inside stemTipNode (never reparented!)
    this.stemTipNode.name = 'SingleApexCrown';
    this.group.add(this.stemTipNode);

    const petalTex = createPetalTextures(maxAnisotropy);
    const pollenTex = createPollenTexture();
    this.disposables.push(petalTex.albedo, petalTex.veinBump, pollenTex);

    const tepalGeo = buildTepalGridGeometry(22, 32);
    const filamentGeo = buildTepalFilamentGeometry();
    const stamenStemGeo = new THREE.CylinderGeometry(0.0034, 0.0054, 0.34, 8);
    stamenStemGeo.translate(0, 0.17, 0);
    const antherGeo = new THREE.CapsuleGeometry(0.011, 0.052, 6, 10);
    antherGeo.rotateZ(Math.PI / 2);
    const pistilGeo = new THREE.CylinderGeometry(0.0058, 0.009, 0.39, 10);
    pistilGeo.translate(0, 0.195, 0);
    const stigmaGeo = new THREE.SphereGeometry(0.017, 12, 10);
    const ovaryGeo = new THREE.CylinderGeometry(0.025, 0.015, 0.082, 12);
    ovaryGeo.rotateX(Math.PI / 2);
    this.disposables.push(tepalGeo, filamentGeo, stamenStemGeo, antherGeo, pistilGeo, stigmaGeo, ovaryGeo);

    const stamenMat = new THREE.MeshStandardMaterial({
      color: 0xeef3de,
      roughness: 0.62,
      metalness: 0.0,
    });
    const pistilMat = new THREE.MeshStandardMaterial({
      color: 0xc2d8a8,
      roughness: 0.48,
      metalness: 0.0,
    });
    this.disposables.push(stamenMat, pistilMat);

    // Shared bloom builder so crown, mid, and lower lateral flowers share exact authentic anatomy
    const createSingleBloom = (
      parentNode: THREE.Group,
      name: string,
      attachOrigin: THREE.Vector3,
      pedicelDir: THREE.Vector3,
      pedicelLen: number,
      tiltUp: number,
      scale: number,
      phaseOffset: number,
      seedBase: number,
      tier: 'lower' | 'mid' | 'crown',
    ): BloomHandle => {
      const dNorm = pedicelDir.clone().normalize();
      const endPt = attachOrigin.clone().addScaledVector(dNorm, pedicelLen);
      const midPt = attachOrigin.clone().lerp(endPt, 0.5);
      midPt.y += tier === 'crown' ? 0.09 : 0.06;

      const pedCurve = new THREE.CatmullRomCurve3([attachOrigin.clone(), midPt, endPt]);
      const pedGeo = buildStemGeometry(
        pedCurve,
        tier === 'crown' ? 0.017 : 0.014,
        tier === 'crown' ? 0.012 : 0.010,
        12,
        8,
      );
      this.disposables.push(pedGeo);
      const pedicelMesh = new THREE.Mesh(pedGeo, this.stemMat);
      pedicelMesh.castShadow = true;
      parentNode.add(pedicelMesh);

      const bractMesh = new THREE.Mesh(bractGeo, this.leafMat);
      bractMesh.position.copy(attachOrigin).add(new THREE.Vector3(0, -0.008, 0));
      bractMesh.rotation.y = Math.atan2(dNorm.x, dNorm.z);
      bractMesh.rotation.x = -0.35;
      bractMesh.scale.setScalar(tier === 'crown' ? 1.0 : 0.85);
      parentNode.add(bractMesh);

      const bloomGroup = new THREE.Group();
      bloomGroup.name = name;
      bloomGroup.position.copy(endPt);

      const faceDir = new THREE.Vector3(dNorm.x, dNorm.y + tiltUp, dNorm.z).normalize();
      const baseQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), faceDir);
      bloomGroup.quaternion.copy(baseQuat);
      bloomGroup.scale.setScalar(scale);

      const ovary = new THREE.Mesh(ovaryGeo, this.stemMat);
      ovary.position.z = -0.025;
      bloomGroup.add(ovary);

      // Share 1 outer + 1 inner tepal shader material & filament material per bloom (lean GPU budget!)
      const outerTepalMat = createTepalShaderMaterial(0.0, seedBase, petalTex.albedo, petalTex.veinBump);
      const innerTepalMat = createTepalShaderMaterial(1.0, seedBase + 0.13, petalTex.albedo, petalTex.veinBump);
      const outerWireMat = createFilamentShaderMaterial(0.0, seedBase);
      const innerWireMat = createFilamentShaderMaterial(1.0, seedBase + 0.13);
      const tepalMats = [outerTepalMat, innerTepalMat];
      const wireMats = [outerWireMat, innerWireMat];
      this.disposables.push(outerTepalMat, innerTepalMat, outerWireMat, innerWireMat);

      for (let t = 0; t < 6; t++) {
        const isInner = t % 2 === 1;
        const rotAngle = (t / 6) * Math.PI * 2 + seedBase * 2.1;

        const tepalPivot = new THREE.Group();
        tepalPivot.rotation.z = rotAngle;

        const tepalMesh = new THREE.Mesh(tepalGeo, isInner ? innerTepalMat : outerTepalMat);
        tepalMesh.frustumCulled = false;
        tepalMesh.userData = { careTarget: 'bud' };
        tepalMesh.layers.enable(1);
        tepalPivot.add(tepalMesh);
        this.budHitMeshes.push(tepalMesh);

        const wireLines = new THREE.LineSegments(filamentGeo, isInner ? innerWireMat : outerWireMat);
        wireLines.frustumCulled = false;
        tepalPivot.add(wireLines);

        bloomGroup.add(tepalPivot);
      }

      // 6 curved stamens with shared velvety pollen anther material + 1 central pistil
      const stamenGroup = new THREE.Group();
      const aMat = new THREE.MeshStandardMaterial({
        map: pollenTex,
        roughness: 0.94,
        metalness: 0.0,
        emissive: 0x6e310d,
        emissiveIntensity: 0.25,
      });
      this.disposables.push(aMat);

      for (let s = 0; s < 6; s++) {
        const sa = (s / 6) * Math.PI * 2 + 0.25;
        const sPivot = new THREE.Group();
        sPivot.rotation.z = sa;
        const sBranch = new THREE.Group();
        sBranch.rotation.x = Math.PI / 2 - 0.34;
        sBranch.add(new THREE.Mesh(stamenStemGeo, stamenMat));

        const anther = new THREE.Mesh(antherGeo, aMat);
        anther.position.set(0, 0.345, 0.01);
        anther.rotation.set(0.22, 0.38, 0.14);
        sBranch.add(anther);

        sPivot.add(sBranch);
        stamenGroup.add(sPivot);
      }

      const pistilBranch = new THREE.Group();
      pistilBranch.rotation.x = Math.PI / 2;
      pistilBranch.add(new THREE.Mesh(pistilGeo, pistilMat));
      for (let l = 0; l < 3; l++) {
        const la = (l / 3) * Math.PI * 2;
        const lobe = new THREE.Mesh(stigmaGeo, pistilMat);
        lobe.position.set(Math.cos(la) * 0.014, 0.39, Math.sin(la) * 0.014);
        lobe.scale.set(0.88, 0.72, 0.88);
        pistilBranch.add(lobe);
      }
      stamenGroup.add(pistilBranch);
      bloomGroup.add(stamenGroup);

      const glowMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffc6e0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.disposables.push(glowMat);
      const coreGlow = new THREE.Sprite(glowMat);
      coreGlow.position.set(0, 0, 0.18);
      coreGlow.scale.setScalar(0.5);
      bloomGroup.add(coreGlow);

      const hitGeo = new THREE.SphereGeometry(0.26, 8, 8);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      this.disposables.push(hitGeo, hitMat);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(0, 0, 0.18);
      hitMesh.userData = { careTarget: 'bud' };
      hitMesh.layers.enable(1);
      bloomGroup.add(hitMesh);
      this.budHitMeshes.push(hitMesh);

      parentNode.add(bloomGroup);

      return {
        group: bloomGroup,
        pedicelMesh,
        bractMesh,
        tepalMats,
        wireMats,
        stamenGroup,
        coreGlow,
        antherMats: [aMat],
        phaseOffset,
        baseQuat,
        tier,
      };
    };

    // 3A. UPPER APEX CROWN: 1 central crown lily + 6 radiating outer lilies
    const crownConfigs: Array<{
      dir: THREE.Vector3;
      len: number;
      tiltUp: number;
      scale: number;
      phaseOffset: number;
    }> = [
      { dir: new THREE.Vector3(0.02, 1.0, 0.08), len: 0.42, tiltUp: 0.16, scale: 1.06, phaseOffset: 0.0 },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.36;
      const tierY = i % 2 === 0 ? 0.54 : 0.72;
      crownConfigs.push({
        dir: new THREE.Vector3(Math.cos(a) * 0.84, tierY, Math.sin(a) * 0.84),
        len: i % 2 === 0 ? 0.38 : 0.33,
        tiltUp: i % 2 === 0 ? 0.05 : 0.14,
        scale: i % 2 === 0 ? 0.96 : 0.90,
        phaseOffset: 0.02 * (i + 1),
      });
    }
    crownConfigs.forEach((cfg, idx) => {
      this.blooms.push(
        createSingleBloom(
          this.stemTipNode,
          `CrownLily_${idx}`,
          new THREE.Vector3(0, 0, 0),
          cfg.dir,
          cfg.len,
          cfg.tiltUp,
          cfg.scale,
          cfg.phaseOffset,
          idx * 0.17,
          'crown',
        ),
      );
    });

    // 3B. LOWER & MID LATERAL FLOWERING BRANCHES sprouting organically from the exact single main stem!
    const lateralSpecs: Array<{
      stemT: number;
      appearAtGrowth: number;
      azimuth: number;
      branchLen: number;
      branchRise: number;
      tier: 'lower' | 'mid';
      scales: [number, number];
      phaseBase: number;
    }> = [
      // Lower tier — fills base above pot rim gracefully (3 branches × 2 blooms = 6 flowers)
      { stemT: 0.28, appearAtGrowth: 0.38, azimuth: 0.42, branchLen: 0.42, branchRise: 0.14, tier: 'lower', scales: [0.64, 0.58], phaseBase: 0.09 },
      { stemT: 0.36, appearAtGrowth: 0.46, azimuth: 2.52, branchLen: 0.46, branchRise: 0.16, tier: 'lower', scales: [0.68, 0.62], phaseBase: 0.11 },
      { stemT: 0.44, appearAtGrowth: 0.52, azimuth: 4.62, branchLen: 0.44, branchRise: 0.15, tier: 'lower', scales: [0.66, 0.60], phaseBase: 0.08 },
      // Mid tier — rich mid-stem cascade staggered around main stem (4 branches × 2 blooms = 8 flowers)
      { stemT: 0.54, appearAtGrowth: 0.60, azimuth: 1.28, branchLen: 0.48, branchRise: 0.19, tier: 'mid', scales: [0.76, 0.70], phaseBase: 0.06 },
      { stemT: 0.62, appearAtGrowth: 0.68, azimuth: 2.86, branchLen: 0.50, branchRise: 0.20, tier: 'mid', scales: [0.78, 0.72], phaseBase: 0.05 },
      { stemT: 0.70, appearAtGrowth: 0.76, azimuth: 4.42, branchLen: 0.46, branchRise: 0.20, tier: 'mid', scales: [0.80, 0.74], phaseBase: 0.04 },
      { stemT: 0.78, appearAtGrowth: 0.84, azimuth: 5.96, branchLen: 0.42, branchRise: 0.21, tier: 'mid', scales: [0.82, 0.76], phaseBase: 0.03 },
    ];

    lateralSpecs.forEach((spec, bIdx) => {
      const pivot = new THREE.Group();
      pivot.name = `LateralBranch_${spec.tier}_${bIdx}`;

      // Sculpted organic arching lateral branch growing straight out of the main stem (+Z local axis)
      const branchTip = new THREE.Vector3(0, spec.branchRise, spec.branchLen);
      const branchMid = new THREE.Vector3(0, spec.branchRise * 0.82 + 0.04, spec.branchLen * 0.48);
      const branchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        branchMid,
        branchTip,
      ]);
      const branchGeo = buildStemGeometry(
        branchCurve,
        spec.tier === 'lower' ? 0.022 : 0.019,
        0.013,
        14,
        8,
      );
      this.disposables.push(branchGeo);
      const branchMesh = new THREE.Mesh(branchGeo, this.stemMat);
      branchMesh.castShadow = true;
      pivot.add(branchMesh);

      // Small green collar bract leaf at the branch fork
      const forkBract = new THREE.Mesh(bractGeo, this.leafMat);
      forkBract.position.set(0, -0.012, 0.02);
      forkBract.rotation.x = -0.18;
      forkBract.scale.setScalar(1.05);
      pivot.add(forkBract);

      // Tiny companion side leaf halfway along the arching branch for fuller greenery between blooms
      const midLeaf = new THREE.Mesh(bractGeo, this.leafMat);
      midLeaf.position.copy(branchMid).add(new THREE.Vector3(0, -0.01, 0));
      midLeaf.rotation.set(-0.22, bIdx % 2 === 0 ? 0.85 : -0.85, 0.08);
      midLeaf.scale.setScalar(1.18);
      pivot.add(midLeaf);

      // Two outward-facing lilies per lateral branch, splayed naturally left & right
      const splayDirs: Array<[THREE.Vector3, number, number]> = [
        [new THREE.Vector3(-0.62, 0.34, 0.86), 0.24, 0.14],
        [new THREE.Vector3(0.58, 0.16, 0.90), 0.21, 0.06],
      ];
      splayDirs.forEach(([dir, pedLen, tiltUp], subIdx) => {
        this.blooms.push(
          createSingleBloom(
            pivot,
            `LateralLily_${spec.tier}_${bIdx}_${subIdx}`,
            branchTip,
            dir,
            pedLen,
            tiltUp,
            spec.scales[subIdx],
            spec.phaseBase + subIdx * 0.03,
            0.35 + bIdx * 0.21 + subIdx * 0.11,
            spec.tier,
          ),
        );
      });

      this.lateralBranches.push({
        pivot,
        stemT: spec.stemT,
        appearAtGrowth: spec.appearAtGrowth,
        azimuth: spec.azimuth,
      });
      this.group.add(pivot);
    });

    // Crown luminous halo sprite
    const crownGlowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xff9ec9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(crownGlowMat);
    this.crownGlow = new THREE.Sprite(crownGlowMat);
    this.crownGlow.position.set(0, -0.25, 0);
    this.crownGlow.scale.setScalar(2.65);
    this.stemTipNode.add(this.crownGlow);

    // Floating luminous pollen/light particles spanning LOWER, MID, and UPPER flower tiers!
    const pCount = 460;
    this.particlePos = new Float32Array(pCount * 3);
    const pColors = new Float32Array(pCount * 3);
    const colA = new THREE.Color(0xffffff);
    const colB = new THREE.Color(0xff96c7);
    const colC = new THREE.Color(0xffe0a8);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pCount; i++) {
      const r = Math.random();
      if (r < 0.44) tmpCol.copy(colA);
      else if (r < 0.84) tmpCol.copy(colB);
      else tmpCol.copy(colC);
      pColors[i * 3] = tmpCol.r;
      pColors[i * 3 + 1] = tmpCol.g;
      pColors[i * 3 + 2] = tmpCol.b;

      this.particleSeeds.push({
        angle: Math.random() * Math.PI * 2,
        radius: 0.22 + Math.random() * 1.25,
        yStart: -1.45 + Math.random() * 1.95,
        speed: 0.20 + Math.random() * 0.42,
        phase: Math.random(),
      });
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    const pMat = new THREE.PointsMaterial({
      map: this.glowTex,
      size: 0.068,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.particles.frustumCulled = false;
    this.disposables.push(pGeo, pMat);
    this.stemTipNode.add(this.particles);

    // Day 1 sprout apex target
    const apexHitGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const apexHitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(apexHitGeo, apexHitMat);
    const apexHit = new THREE.Mesh(apexHitGeo, apexHitMat);
    apexHit.position.set(0, 0.12, 0);
    apexHit.userData = { careTarget: 'bud' };
    apexHit.layers.enable(1);
    this.stemTipNode.add(apexHit);
    this.budHitMeshes.push(apexHit);

    // Initialize to Day 1 sprout with small tender visible apical bud
    this.updateGeometryForGrowth(0.34);
  }

  public setDayStage(day: 1 | 2 | 3 | 4, instant = false): void {
    // Every single stage shows a visible, botanically accurate plant + apex bud/flowers!
    if (day === 1) {
      this.targetGrowth = 0.34;
      this.targetCrownScale = 0.22; // tender tiny nascent shoot tip bud
      this.targetBloom = 0.0;
    } else if (day === 2) {
      this.targetGrowth = 0.72;
      this.targetCrownScale = 0.44; // developing green baby buds emerging at apex
      this.targetBloom = 0.0;
    } else if (day === 3) {
      this.targetGrowth = 1.0;
      this.targetCrownScale = 1.0; // full plump blush-pink closed lily buds
      this.targetBloom = 0.0;
    } else {
      this.targetGrowth = 1.0;
      this.targetCrownScale = 1.0; // full luminous open 7-lily crown
      this.targetBloom = 1.0;
    }

    if (instant) {
      this.currentGrowth = this.targetGrowth;
      this.currentCrownScale = this.targetCrownScale;
      this.currentBloom = this.targetBloom;
      this.updateGeometryForGrowth(this.currentGrowth);
    }
  }

  public getApexWorldPosition(): THREE.Vector3 {
    return this.apexWorldPos.clone();
  }

  public getCurrentStemHeight(): number {
    return this.apexWorldPos.y - SOIL_SURFACE_Y;
  }

  /**
   * Returns world positions along the mid-span of up to 4 well-spaced visible leaves
   * so the interactive misting atomizer places target markers right on real leaves.
   */
  public getLeafCareWorldTargets(count = 4): THREE.Vector3[] {
    this.group.updateMatrixWorld(true);
    const visibleLeaves = this.leaves.filter((l) => l.pivot.visible);
    if (visibleLeaves.length === 0) {
      return [this.apexWorldPos.clone().add(new THREE.Vector3(0.22, -0.25, 0.14))];
    }
    const chosen: THREE.Vector3[] = [];
    const pickCount = Math.min(count, visibleLeaves.length);
    for (let i = 0; i < pickCount; i++) {
      const idx = Math.floor(((i + 0.5) / pickCount) * visibleLeaves.length);
      const leaf = visibleLeaves[Math.min(visibleLeaves.length - 1, idx)];
      const mesh = leaf.pivot.children[0] as THREE.Mesh | undefined;
      const localTip = new THREE.Vector3(0, 0.06, 0.34);
      if (mesh) {
        mesh.localToWorld(localTip);
      } else {
        leaf.pivot.localToWorld(localTip);
      }
      chosen.push(localTip);
    }
    return chosen;
  }

  /**
   * Returns world positions of distinct apex buds/flowers for the interactive botanical care brush.
   */
  public getBudCareWorldTargets(): THREE.Vector3[] {
    this.group.updateMatrixWorld(true);
    if (this.currentCrownScale < 0.35) {
      return [this.apexWorldPos.clone()];
    }
    const visibleBlooms = this.blooms.filter((b) => {
      let node: THREE.Object3D | null = b.group;
      while (node) {
        if (!node.visible) return false;
        node = node.parent;
      }
      return true;
    });
    if (visibleBlooms.length === 0) {
      return [this.apexWorldPos.clone()];
    }
    const targetIndices =
      visibleBlooms.length >= 12
        ? [0, 2, Math.floor(visibleBlooms.length * 0.55), visibleBlooms.length - 3]
        : [0, Math.min(1, visibleBlooms.length - 1), Math.min(4, visibleBlooms.length - 1)];
    const unique = Array.from(new Set(targetIndices));
    return unique.map((i) => {
      const b = visibleBlooms[i];
      const pt = new THREE.Vector3(0, 0, 0.22);
      b.group.localToWorld(pt);
      return pt;
    });
  }

  private updateGeometryForGrowth(growth: number): void {
    const posAttr = this.stemMesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const radialCount = 15;
    const ringCount = 49;
    const g = Math.max(0.08, Math.min(1, growth));

    for (let i = 0; i < ringCount; i++) {
      const t = i / (ringCount - 1);
      const scaledT = t * g;
      const thickScale = THREE.MathUtils.lerp(0.72, 1.0, g);
      const pTarget = this.stemCurve.getPointAt(scaledT);
      const pOrig = this.stemCurve.getPointAt(t);

      for (let j = 0; j < radialCount; j++) {
        const idx = (i * radialCount + j) * 3;
        const dx = this.fullStemPositions[idx] - pOrig.x;
        const dy = this.fullStemPositions[idx + 1] - pOrig.y;
        const dz = this.fullStemPositions[idx + 2] - pOrig.z;
        arr[idx] = pTarget.x + dx * thickScale;
        arr[idx + 1] = pTarget.y + dy * thickScale;
        arr[idx + 2] = pTarget.z + dz * thickScale;
      }
    }
    posAttr.needsUpdate = true;
    this.stemMesh.geometry.computeVertexNormals();

    this.stemCurve.getPointAt(g, this._tmpPos);
    this.stemTipNode.position.copy(this._tmpPos);
    this.apexWorldPos.copy(this._tmpPos).add(new THREE.Vector3(0, this.currentCrownScale * 0.25, 0));

    this.stemCurve.getTangentAt(g, this._tmpDir);
    this._tmpQuat.setFromUnitVectors(this._up, this._tmpDir);
    this.stemTipNode.quaternion.copy(this._tmpQuat);
  }

  public update(
    dt: number,
    elapsed: number,
    options: {
      finaleTime: number;
      finaleDuration: number;
      leafBounce: number;
      budGlowBoost: number;
      isDay4Idle: boolean;
    },
  ): void {
    const prevGrowth = this.currentGrowth;
    this.currentGrowth = THREE.MathUtils.damp(this.currentGrowth, this.targetGrowth, 3.4, dt);
    this.currentCrownScale = THREE.MathUtils.damp(this.currentCrownScale, this.targetCrownScale, 3.8, dt);
    this.currentBloom = THREE.MathUtils.damp(this.currentBloom, this.targetBloom, 2.4, dt);

    if (Math.abs(this.currentGrowth - prevGrowth) > 0.0005 || this.currentGrowth < 0.999) {
      this.updateGeometryForGrowth(this.currentGrowth);
    } else {
      this.stemCurve.getPointAt(this.currentGrowth, this._tmpPos);
      this.stemTipNode.position.copy(this._tmpPos);
      this.apexWorldPos.copy(this._tmpPos).add(new THREE.Vector3(0, this.currentCrownScale * 0.25, 0));
    }

    // Align crown along exact single stem tangent + gentle organic wind sway
    this.stemCurve.getTangentAt(this.currentGrowth, this._tmpDir);
    this._tmpQuat.setFromUnitVectors(this._up, this._tmpDir);
    this.stemTipNode.quaternion.copy(this._tmpQuat);
    const wind = Math.sin(elapsed * 0.72) * 0.015;
    this.stemTipNode.rotateZ(wind * 1.4);
    this.stemTipNode.rotateX(Math.cos(elapsed * 0.53) * 0.01);

    // Animate every leaf along the exact single main stem
    for (let i = 0; i < this.leaves.length; i++) {
      const leaf = this.leaves[i];
      const reveal = THREE.MathUtils.clamp((this.currentGrowth - leaf.appearAtGrowth) / 0.14, 0, 1);
      if (reveal <= 0.001) {
        leaf.pivot.visible = false;
        continue;
      }
      leaf.pivot.visible = true;
      const easedReveal = 1 - Math.pow(1 - reveal, 3);
      const tPos = Math.min(this.currentGrowth * 0.96, leaf.stemT * this.currentGrowth);
      this.stemCurve.getPointAt(tPos, this._tmpPos);
      leaf.pivot.position.copy(this._tmpPos);
      leaf.pivot.scale.setScalar(leaf.baseScale * easedReveal);
      const sway =
        Math.sin(elapsed * 1.02 + i * 0.65) * 0.028 +
        options.leafBounce * 0.08 * Math.sin(i);
      leaf.pivot.rotation.y = leaf.azimuth;
      leaf.pivot.rotation.x = sway;
    }

    this.leafMat.emissiveIntensity = THREE.MathUtils.damp(
      this.leafMat.emissiveIntensity,
      0.13 + Math.abs(options.leafBounce) * 0.35,
      6,
      dt,
    );

    // Keep upper apex crown visible across every single stage
    this.stemTipNode.scale.setScalar(Math.max(0.18, this.currentCrownScale));

    // Animate lower & mid lateral flowering branches organically out of the single main stem
    for (let i = 0; i < this.lateralBranches.length; i++) {
      const br = this.lateralBranches[i];
      const reveal = THREE.MathUtils.clamp((this.currentGrowth - br.appearAtGrowth) / 0.18, 0, 1);
      if (reveal <= 0.001) {
        br.pivot.visible = false;
        continue;
      }
      br.pivot.visible = true;
      const easedReveal = 1 - Math.pow(1 - reveal, 3);
      const tPos = Math.min(this.currentGrowth * 0.94, br.stemT * this.currentGrowth);
      this.stemCurve.getPointAt(tPos, this._tmpPos);
      br.pivot.position.copy(this._tmpPos);
      br.pivot.scale.setScalar(easedReveal * THREE.MathUtils.lerp(0.68, 1.0, this.currentCrownScale));
      br.pivot.rotation.y = br.azimuth;
      br.pivot.rotation.x = Math.sin(elapsed * 0.9 + i * 1.1) * 0.018;
      br.pivot.rotation.z = Math.cos(elapsed * 0.75 + i * 0.8) * 0.014;
    }

    this.blooms.forEach((b) => {
      b.group.visible = true;
      b.pedicelMesh.visible = true;
      b.bractMesh.visible = true;
    });

    // Day 4 grand finale parameters vs resting realistic state
    let unfurl = 0;
    let formProgress = 1;
    let wireProgress = 0;
    let wireOpacity = 0;
    let veinGlow = 0.08;
    let haloOpacity = 0;
    let particleOpacity = 0;
    let particleSpread = 1.0;

    if (options.finaleTime >= 0) {
      const f = THREE.MathUtils.clamp(options.finaleTime / options.finaleDuration, 0, 1);

      wireProgress = THREE.MathUtils.smoothstep(f, 0.0, 0.28);
      wireOpacity =
        THREE.MathUtils.smoothstep(f, 0.0, 0.08) *
        (1.0 - THREE.MathUtils.smoothstep(f, 0.72, 1.0) * 0.68);

      formProgress = THREE.MathUtils.smoothstep(f, 0.10, 0.44);
      unfurl = Math.pow(THREE.MathUtils.smoothstep(f, 0.18, 0.70), 0.9);

      veinGlow =
        0.2 +
        Math.sin(Math.min(1, f * 1.15) * Math.PI) * 1.15 +
        THREE.MathUtils.smoothstep(f, 0.55, 1.0) * 0.26;

      haloOpacity =
        THREE.MathUtils.smoothstep(f, 0.22, 0.55) *
        (0.48 - THREE.MathUtils.smoothstep(f, 0.75, 1.0) * 0.26);

      particleOpacity =
        THREE.MathUtils.smoothstep(f, 0.12, 0.35) *
        (0.92 - THREE.MathUtils.smoothstep(f, 0.85, 1.0) * 0.48);
      particleSpread = 0.7 + THREE.MathUtils.smoothstep(f, 0.2, 0.85) * 0.85;
    } else if (options.isDay4Idle) {
      // Natural realistic fully bloomed lilies with delicate luminous edge accent
      unfurl = 1.0;
      formProgress = 1.0;
      wireProgress = 1.0;
      wireOpacity = 0.14 + Math.sin(elapsed * 1.1) * 0.04 + options.budGlowBoost * 0.35;
      veinGlow = 0.22 + Math.sin(elapsed * 1.0) * 0.05 + options.budGlowBoost * 0.45;
      haloOpacity = 0.16 + options.budGlowBoost * 0.22;
      particleOpacity = 0.38;
      particleSpread = 1.05;
    } else {
      unfurl = 0.0;
      formProgress = 1.0;
      wireProgress = options.budGlowBoost > 0.02 ? 1.0 : 0.0;
      wireOpacity = options.budGlowBoost * 0.55;
      veinGlow = 0.04 + options.budGlowBoost * 0.55;
      haloOpacity = options.budGlowBoost * 0.22;
      particleOpacity = options.budGlowBoost * 0.3;
      particleSpread = 0.6;
    }

    this.blooms.forEach((b, idx) => {
      const localUnfurl =
        options.finaleTime >= 0
          ? THREE.MathUtils.clamp(unfurl - b.phaseOffset * 0.22 * (1 - unfurl), 0, 1)
          : unfurl;
      const localForm =
        options.finaleTime >= 0
          ? THREE.MathUtils.clamp(formProgress - b.phaseOffset * 0.14 * (1 - formProgress), 0, 1)
          : formProgress;

      for (const m of b.tepalMats) {
        m.uniforms.uTime.value = elapsed;
        m.uniforms.uUnfurl.value = localUnfurl;
        m.uniforms.uForm.value = localForm;
        m.uniforms.uVeinGlow.value = veinGlow;
      }
      for (const m of b.wireMats) {
        m.uniforms.uTime.value = elapsed;
        m.uniforms.uUnfurl.value = localUnfurl;
        m.uniforms.uWireProgress.value = wireProgress;
        m.uniforms.uWireOpacity.value = wireOpacity;
      }

      const stamenReveal = THREE.MathUtils.smoothstep(localUnfurl, 0.28, 0.85);
      b.stamenGroup.visible = stamenReveal > 0.02;
      b.stamenGroup.scale.set(
        0.45 + 0.55 * stamenReveal,
        0.45 + 0.55 * stamenReveal,
        Math.max(0.01, stamenReveal),
      );

      for (const aMat of b.antherMats) {
        aMat.emissiveIntensity = 0.16 + stamenReveal * (0.28 + Math.sin(elapsed * 1.8 + idx) * 0.06);
      }

      const cgMat = b.coreGlow.material as THREE.SpriteMaterial;
      cgMat.opacity = haloOpacity * (0.65 + 0.35 * Math.sin(elapsed * 1.4 + idx));
      b.coreGlow.scale.setScalar(0.36 + localUnfurl * 0.52);

      b.group.quaternion.copy(b.baseQuat);
      b.group.rotateX(Math.sin(elapsed * 0.85 + idx * 1.3) * 0.02);
    });

    (this.crownGlow.material as THREE.SpriteMaterial).opacity =
      options.finaleTime >= 0
        ? haloOpacity * 0.45
        : options.budGlowBoost * 0.3 + (options.isDay4Idle ? 0.1 : 0);

    const pMat = this.particles.material as THREE.PointsMaterial;
    pMat.opacity = particleOpacity;
    if (particleOpacity > 0.01) {
      for (let i = 0; i < this.particleSeeds.length; i++) {
        const s = this.particleSeeds[i];
        const cycle = (s.phase + elapsed * s.speed * (options.finaleTime >= 0 ? 0.4 : 0.2)) % 1.0;
        const ang = s.angle + elapsed * 0.32 + cycle * 2.2;
        const rad = s.radius * (0.4 + cycle * 0.85) * particleSpread;
        const rise = s.yStart + cycle * 1.35;
        this.particlePos[i * 3] = Math.cos(ang) * rad;
        this.particlePos[i * 3 + 1] = rise;
        this.particlePos[i * 3 + 2] = Math.sin(ang) * rad;
      }
      (this.particles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
