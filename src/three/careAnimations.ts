import * as THREE from 'three';
import { SOIL_SURFACE_Y } from './potGeometry';

function createSoftGlowSprite(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

interface DropParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  delay: number;
  life: number;
}

export class CareAnimationController {
  public readonly group = new THREE.Group();

  private readonly glowTex: THREE.CanvasTexture;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Water droplets
  private waterTimer = -1;
  private readonly waterCount = 95;
  private readonly waterDrops: DropParticle[] = [];
  private readonly waterPos: Float32Array;
  private readonly waterPoints: THREE.Points;

  // Soil pulse ring
  private soilTimer = -1;
  private readonly soilRing1: THREE.Mesh;
  private readonly soilRing2: THREE.Mesh;
  private readonly soilSparkPos: Float32Array;
  private readonly soilSparks: THREE.Points;

  // Leaf mist spray
  private leafTimer = -1;
  private readonly leafCount = 120;
  private readonly leafSeeds: Array<{ angle: number; r: number; y: number; speed: number; delay: number }> = [];
  private readonly leafPos: Float32Array;
  private readonly leafPoints: THREE.Points;

  // Bud care luminous helix
  private budTimer = -1;
  private readonly budCount = 110;
  private readonly budSeeds: Array<{ phase: number; radius: number; yOff: number; speed: number }> = [];
  private readonly budPos: Float32Array;
  private readonly budPoints: THREE.Points;
  private readonly apexPos = new THREE.Vector3(0, 2.0, 0);

  constructor() {
    this.glowTex = createSoftGlowSprite();
    this.disposables.push(this.glowTex);

    // 1. Watering droplets
    this.waterPos = new Float32Array(this.waterCount * 3);
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(this.waterPos, 3));
    const wMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xaadfff,
      size: 0.085,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.waterPoints = new THREE.Points(wGeo, wMat);
    this.waterPoints.frustumCulled = false;
    this.disposables.push(wGeo, wMat);
    this.group.add(this.waterPoints);

    for (let i = 0; i < this.waterCount; i++) {
      this.waterDrops.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, delay: 0, life: 0 });
    }

    // 2. Soil check ripples & warm golden shimmer
    const rGeo = new THREE.RingGeometry(0.14, 0.165, 48);
    rGeo.rotateX(-Math.PI / 2);
    const rMat1 = new THREE.MeshBasicMaterial({
      color: 0xf4cf94,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const rMat2 = rMat1.clone();
    this.soilRing1 = new THREE.Mesh(rGeo, rMat1);
    this.soilRing2 = new THREE.Mesh(rGeo, rMat2);
    this.soilRing1.position.y = SOIL_SURFACE_Y + 0.055;
    this.soilRing2.position.y = SOIL_SURFACE_Y + 0.055;
    this.disposables.push(rGeo, rMat1, rMat2);
    this.group.add(this.soilRing1, this.soilRing2);

    this.soilSparkPos = new Float32Array(50 * 3);
    const ssGeo = new THREE.BufferGeometry();
    ssGeo.setAttribute('position', new THREE.BufferAttribute(this.soilSparkPos, 3));
    const ssMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xf7dca2,
      size: 0.065,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.soilSparks = new THREE.Points(ssGeo, ssMat);
    this.soilSparks.frustumCulled = false;
    this.disposables.push(ssGeo, ssMat);
    this.group.add(this.soilSparks);

    // 3. Leaf mist
    this.leafPos = new Float32Array(this.leafCount * 3);
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(this.leafPos, 3));
    const lMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xc2ffe3,
      size: 0.075,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.leafPoints = new THREE.Points(lGeo, lMat);
    this.leafPoints.frustumCulled = false;
    this.disposables.push(lGeo, lMat);
    this.group.add(this.leafPoints);

    for (let i = 0; i < this.leafCount; i++) {
      this.leafSeeds.push({
        angle: Math.random() * Math.PI * 2,
        r: 0.12 + Math.random() * 0.55,
        y: SOIL_SURFACE_Y + 0.18 + Math.random() * 1.15,
        speed: 0.35 + Math.random() * 0.5,
        delay: Math.random() * 0.45,
      });
    }

    // 4. Bud care luminous spiral
    this.budPos = new Float32Array(this.budCount * 3);
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(this.budPos, 3));
    const bMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xffb8d9,
      size: 0.08,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.budPoints = new THREE.Points(bGeo, bMat);
    this.budPoints.frustumCulled = false;
    this.disposables.push(bGeo, bMat);
    this.group.add(this.budPoints);

    for (let i = 0; i < this.budCount; i++) {
      this.budSeeds.push({
        phase: (i / this.budCount) * Math.PI * 6,
        radius: 0.14 + Math.random() * 0.42,
        yOff: (Math.random() - 0.5) * 0.55,
        speed: 1.5 + Math.random() * 1.4,
      });
    }
  }

  public triggerWater(): void {
    this.waterTimer = 0;
    for (let i = 0; i < this.waterCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spread = 0.05 + Math.random() * 0.34;
      this.waterDrops[i] = {
        x: Math.cos(a) * spread * 0.65,
        y: SOIL_SURFACE_Y + 1.05 + Math.random() * 0.35,
        z: Math.sin(a) * spread * 0.65,
        vx: Math.cos(a) * spread * 0.28,
        vy: -0.9 - Math.random() * 0.6,
        vz: Math.sin(a) * spread * 0.28,
        delay: (i / this.waterCount) * 1.15,
        life: 0,
      };
    }
  }

  public triggerSoil(): void {
    this.soilTimer = 0;
    for (let i = 0; i < 50; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.42;
      this.soilSparkPos[i * 3] = Math.cos(a) * r;
      this.soilSparkPos[i * 3 + 1] = SOIL_SURFACE_Y + 0.06;
      this.soilSparkPos[i * 3 + 2] = Math.sin(a) * r;
    }
    (this.soilSparks.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public triggerLeaf(stemHeight: number): void {
    this.leafTimer = 0;
    for (let i = 0; i < this.leafCount; i++) {
      this.leafSeeds[i].y = SOIL_SURFACE_Y + 0.14 + Math.random() * Math.max(0.45, stemHeight * 0.85);
      this.leafSeeds[i].angle = Math.random() * Math.PI * 2;
    }
  }

  public triggerBud(apex: THREE.Vector3): void {
    this.budTimer = 0;
    this.apexPos.copy(apex);
  }

  public isActive(): boolean {
    return this.waterTimer >= 0 || this.soilTimer >= 0 || this.leafTimer >= 0 || this.budTimer >= 0;
  }

  public update(dt: number, currentApex: THREE.Vector3): { soilPulse: number; leafBounce: number; budGlow: number } {
    let soilPulse = 0;
    let leafBounce = 0;
    let budGlow = 0;

    // 1. Watering
    if (this.waterTimer >= 0) {
      this.waterTimer += dt;
      const dur = 2.4;
      const wMat = this.waterPoints.material as THREE.PointsMaterial;
      if (this.waterTimer > dur) {
        this.waterTimer = -1;
        wMat.opacity = 0;
      } else {
        const env = Math.sin((this.waterTimer / dur) * Math.PI);
        wMat.opacity = Math.min(0.95, env * 1.15);
        for (let i = 0; i < this.waterCount; i++) {
          const d = this.waterDrops[i];
          const lt = this.waterTimer - d.delay;
          if (lt < 0 || lt > 0.95) {
            this.waterPos[i * 3 + 1] = -20;
            continue;
          }
          const t = lt;
          const x = d.x + d.vx * t;
          const z = d.z + d.vz * t;
          const y = d.y + d.vy * t - 1.35 * t * t;
          this.waterPos[i * 3] = x;
          this.waterPos[i * 3 + 1] = y < SOIL_SURFACE_Y + 0.02 ? -20 : y;
          this.waterPos[i * 3 + 2] = z;
        }
        (this.waterPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // 2. Soil check
    if (this.soilTimer >= 0) {
      this.soilTimer += dt;
      const dur = 2.0;
      const m1 = this.soilRing1.material as THREE.MeshBasicMaterial;
      const m2 = this.soilRing2.material as THREE.MeshBasicMaterial;
      const sMat = this.soilSparks.material as THREE.PointsMaterial;
      if (this.soilTimer > dur) {
        this.soilTimer = -1;
        m1.opacity = 0;
        m2.opacity = 0;
        sMat.opacity = 0;
      } else {
        const p1 = Math.min(1, this.soilTimer / 1.35);
        const p2 = Math.max(0, Math.min(1, (this.soilTimer - 0.35) / 1.35));
        this.soilRing1.scale.setScalar(0.8 + p1 * 2.5);
        this.soilRing2.scale.setScalar(0.8 + p2 * 2.5);
        m1.opacity = Math.sin(p1 * Math.PI) * 0.72;
        m2.opacity = Math.sin(p2 * Math.PI) * 0.58;
        soilPulse = Math.sin((this.soilTimer / dur) * Math.PI);

        sMat.opacity = soilPulse * 0.85;
        for (let i = 0; i < 50; i++) {
          this.soilSparkPos[i * 3 + 1] += dt * (0.28 + (i % 5) * 0.06);
        }
        (this.soilSparks.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // 3. Leaf mist
    if (this.leafTimer >= 0) {
      this.leafTimer += dt;
      const dur = 2.2;
      const lMat = this.leafPoints.material as THREE.PointsMaterial;
      if (this.leafTimer > dur) {
        this.leafTimer = -1;
        lMat.opacity = 0;
      } else {
        const p = this.leafTimer / dur;
        lMat.opacity = Math.sin(p * Math.PI) * 0.8;
        leafBounce = Math.sin(p * Math.PI * 3) * (1 - p);
        for (let i = 0; i < this.leafCount; i++) {
          const s = this.leafSeeds[i];
          const lt = Math.max(0, this.leafTimer - s.delay);
          const ang = s.angle + lt * s.speed * 0.65;
          const rad = s.r * (0.55 + Math.min(1, lt * 0.9) * 0.55);
          this.leafPos[i * 3] = Math.cos(ang) * rad;
          this.leafPos[i * 3 + 1] = s.y + lt * 0.14 - lt * lt * 0.05;
          this.leafPos[i * 3 + 2] = Math.sin(ang) * rad;
        }
        (this.leafPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // 4. Bud care spiral
    if (this.budTimer >= 0) {
      this.budTimer += dt;
      const dur = 2.5;
      const bMat = this.budPoints.material as THREE.PointsMaterial;
      if (this.budTimer > dur) {
        this.budTimer = -1;
        bMat.opacity = 0;
      } else {
        const p = this.budTimer / dur;
        budGlow = Math.sin(p * Math.PI);
        bMat.opacity = budGlow * 0.92;
        this.apexPos.lerp(currentApex, 0.15);
        for (let i = 0; i < this.budCount; i++) {
          const s = this.budSeeds[i];
          const a = s.phase + this.budTimer * s.speed;
          const r = s.radius * (1.2 - p * 0.45);
          this.budPos[i * 3] = this.apexPos.x + Math.cos(a) * r;
          this.budPos[i * 3 + 1] = this.apexPos.y + s.yOff + (p - 0.35) * 0.38;
          this.budPos[i * 3 + 2] = this.apexPos.z + Math.sin(a) * r;
        }
        (this.budPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    return { soilPulse, leafBounce, budGlow };
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
