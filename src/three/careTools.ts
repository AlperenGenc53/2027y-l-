import * as THREE from 'three';
import type { CareTaskId } from '../config/gardenConfig';
import { SOIL_SURFACE_Y, soilHeightAt } from './potGeometry';

export type WaterStage =
  | 'move_to_faucet'
  | 'open_faucet'
  | 'filling'
  | 'move_to_pot'
  | 'pouring'
  | 'done';

export interface CareToolHint {
  taskId: CareTaskId | null;
  text: string | null;
  progress: number; // 0..1
}

export interface CareToolUpdateResult {
  soilStirImpulse: number;
  soilWetnessBoost: number;
  leafBounceImpulse: number;
  budGlowImpulse: number;
}

interface TargetNode {
  worldPos: THREE.Vector3;
  ring: THREE.Mesh;
  done: boolean;
  progress: number;
}

interface BurstParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createSoftDotTexture(innerColor = 'rgba(255,255,255,1)', outerColor = 'rgba(180,225,255,0)'): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, innerColor);
  g.addColorStop(0.45, innerColor.replace(',1)', ',0.55)'));
  g.addColorStop(1.0, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedMetal(color: number, roughness = 0.28): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.9,
    roughness,
    clearcoat: 0.25,
    clearcoatRoughness: 0.28,
  });
}

export class CareToolController {
  public readonly group = new THREE.Group();

  private activeTask: CareTaskId | null = null;
  private waterStage: WaterStage = 'move_to_faucet';
  private waterLevel = 0; // 0..1 inside the glass watering can
  private faucetOpenAngle = 0;
  private faucetTargetAngle = 0;
  private faucetSpoutPos = new THREE.Vector3(-1.02, 1.04, 0);
  private canBasePos = new THREE.Vector3(1.12, 0.22, 0);
  private canTilt = 0;

  private isDraggingTool = false;
  private activeDragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private dragOffset = new THREE.Vector3();

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly dropTex: THREE.CanvasTexture;
  private readonly dustTex: THREE.CanvasTexture;
  private readonly sparkTex: THREE.CanvasTexture;

  // --- WATERING TOOL ASSEMBLY ---
  private readonly waterGroup = new THREE.Group();
  private readonly faucetGroup = new THREE.Group();
  private readonly faucetHandle = new THREE.Group();
  private readonly faucetHitMesh: THREE.Mesh;
  private readonly faucetGuideRing: THREE.Mesh;
  private readonly faucetZoneRing: THREE.Mesh;
  private readonly potPourZoneRing: THREE.Mesh;
  private readonly faucetStream: THREE.Mesh;
  private readonly canGroup = new THREE.Group();
  private readonly canVisual = new THREE.Group();
  private readonly canHitMesh: THREE.Mesh;
  private readonly canWaterMesh: THREE.Mesh;
  private readonly canWaterSurface: THREE.Mesh;
  private readonly pourStream: THREE.Mesh;
  private readonly pourStreamMat: THREE.MeshPhysicalMaterial;

  // --- SOIL TROWEL ASSEMBLY ---
  private readonly soilGroup = new THREE.Group();
  private readonly trowelGroup = new THREE.Group();
  private readonly trowelVisual = new THREE.Group();
  private readonly trowelHitMesh: THREE.Mesh;

  // --- LEAF MISTER ASSEMBLY ---
  private readonly leafGroup = new THREE.Group();
  private readonly misterGroup = new THREE.Group();
  private readonly misterVisual = new THREE.Group();
  private readonly misterHitMesh: THREE.Mesh;
  private readonly misterSprayCone: THREE.Mesh;

  // --- BUD BRUSH ASSEMBLY ---
  private readonly budGroup = new THREE.Group();
  private readonly brushGroup = new THREE.Group();
  private readonly brushVisual = new THREE.Group();
  private readonly brushHitMesh: THREE.Mesh;
  private readonly brushTipGlow: THREE.Sprite;

  // --- TARGETS & PARTICLES ---
  private readonly targetsGroup = new THREE.Group();
  private targets: TargetNode[] = [];
  private targetRingGeo: THREE.RingGeometry;

  private readonly burstMax = 110;
  private readonly burstPool: BurstParticle[] = [];
  private readonly burstPos = new Float32Array(110 * 3);
  private readonly burstPoints: THREE.Points;
  private readonly burstMat: THREE.PointsMaterial;

  private soilStirImpulse = 0;
  private soilWetnessBoost = 0;
  private leafBounceImpulse = 0;
  private budGlowImpulse = 0;
  private sprayTimer = 0;
  private lastHintText: string | null = null;
  private lastHintProgress = -1;

  private readonly _tmpV = new THREE.Vector3();
  private readonly _tmpV2 = new THREE.Vector3();
  private readonly _hit = new THREE.Vector3();

  private readonly onHint: (hint: CareToolHint) => void;
  private readonly onComplete: (taskId: CareTaskId) => void;
  private readonly onEffectPulse?: (kind: 'faucet' | 'pour' | 'soil' | 'mist' | 'brush') => void;
  private pulseCooldown = 0;

  constructor(options: {
    onHint: (hint: CareToolHint) => void;
    onComplete: (taskId: CareTaskId) => void;
    onEffectPulse?: (kind: 'faucet' | 'pour' | 'soil' | 'mist' | 'brush') => void;
  }) {
    this.onHint = options.onHint;
    this.onComplete = options.onComplete;
    this.onEffectPulse = options.onEffectPulse;
    this.group.name = 'InteractiveCareTools';

    this.dropTex = createSoftDotTexture('rgba(220,242,255,1)', 'rgba(130,195,255,0)');
    this.dustTex = createSoftDotTexture('rgba(215,180,145,1)', 'rgba(110,80,55,0)');
    this.sparkTex = createSoftDotTexture('rgba(255,225,242,1)', 'rgba(255,120,185,0)');
    this.disposables.push(this.dropTex, this.dustTex, this.sparkTex);

    const brassMat = createBrushedMetal(0xd4af72, 0.28);
    const copperMat = createBrushedMetal(0xc98a68, 0.24);
    const roseGoldMat = createBrushedMetal(0xe8bfd0, 0.2);
    const steelMat = createBrushedMetal(0xd0d4dc, 0.22);
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x4f3524,
      roughness: 0.64,
      metalness: 0.04,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f2ff,
      roughness: 0.08,
      metalness: 0.02,
      transmission: 0.0,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x76c7ff,
      roughness: 0.06,
      metalness: 0.02,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
      emissive: 0x266591,
      emissiveIntensity: 0.28,
    });
    this.pourStreamMat = new THREE.MeshPhysicalMaterial({
      color: 0xa8dfff,
      roughness: 0.05,
      metalness: 0.02,
      transparent: true,
      opacity: 0.76,
      emissive: 0x4da0dc,
      emissiveIntensity: 0.34,
    });
    const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(
      brassMat,
      copperMat,
      roseGoldMat,
      steelMat,
      walnutMat,
      glassMat,
      waterMat,
      this.pourStreamMat,
      invisibleHitMat,
    );

    // =========================================================================
    // 1. WATERING: Minimalist Brushed-Brass Faucet + Glass & Copper Watering Can
    // =========================================================================
    this.waterGroup.visible = false;
    this.group.add(this.waterGroup);

    // Faucet stand positioned cleanly left of the pot
    this.faucetGroup.position.set(-1.38, 0, 0);
    const fBaseGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.05, 28);
    const fColGeo = new THREE.CylinderGeometry(0.036, 0.044, 1.18, 20);
    const fCollarGeo = new THREE.TorusGeometry(0.044, 0.01, 10, 24);
    const fSpoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.14, 0),
      new THREE.Vector3(0.06, 1.24, 0),
      new THREE.Vector3(0.24, 1.25, 0),
      new THREE.Vector3(0.35, 1.13, 0),
      new THREE.Vector3(0.36, 1.04, 0),
    ]);
    const fSpoutGeo = new THREE.TubeGeometry(fSpoutCurve, 26, 0.022, 12, false);
    const fTipGeo = new THREE.CylinderGeometry(0.028, 0.024, 0.038, 16);
    this.disposables.push(fBaseGeo, fColGeo, fCollarGeo, fSpoutGeo, fTipGeo);

    const fBase = new THREE.Mesh(fBaseGeo, brassMat);
    fBase.position.y = 0.025;
    fBase.castShadow = true;
    const fCol = new THREE.Mesh(fColGeo, brassMat);
    fCol.position.y = 0.61;
    fCol.castShadow = true;
    const fCollar = new THREE.Mesh(fCollarGeo, brassMat);
    fCollar.rotation.x = Math.PI / 2;
    fCollar.position.y = 0.06;
    const fSpout = new THREE.Mesh(fSpoutGeo, brassMat);
    fSpout.castShadow = true;
    const fTip = new THREE.Mesh(fTipGeo, brassMat);
    fTip.position.set(0.36, 1.04, 0);
    this.faucetGroup.add(fBase, fCol, fCollar, fSpout, fTip);

    // Clickable brass cross-handle atop the faucet column
    this.faucetHandle.position.set(0, 1.24, 0);
    const hStemGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.07, 12);
    const hBarGeo = new THREE.CapsuleGeometry(0.012, 0.16, 6, 10);
    hBarGeo.rotateZ(Math.PI / 2);
    const hBar2Geo = new THREE.CapsuleGeometry(0.012, 0.16, 6, 10);
    hBar2Geo.rotateX(Math.PI / 2);
    this.disposables.push(hStemGeo, hBarGeo, hBar2Geo);
    const hStem = new THREE.Mesh(hStemGeo, brassMat);
    hStem.position.y = 0.02;
    const hBar1 = new THREE.Mesh(hBarGeo, brassMat);
    hBar1.position.y = 0.055;
    const hBar2 = new THREE.Mesh(hBar2Geo, brassMat);
    hBar2.position.y = 0.055;
    this.faucetHandle.add(hStem, hBar1, hBar2);
    this.faucetGroup.add(this.faucetHandle);

    // Soft invitation ring around faucet handle when waiting to be opened
    const fGuideGeo = new THREE.TorusGeometry(0.15, 0.008, 8, 36);
    const fGuideMat = new THREE.MeshBasicMaterial({
      color: 0x99dcff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.disposables.push(fGuideGeo, fGuideMat);
    this.faucetGuideRing = new THREE.Mesh(fGuideGeo, fGuideMat);
    this.faucetGuideRing.position.set(0, 1.29, 0);
    this.faucetGuideRing.rotation.x = Math.PI / 2;
    this.faucetGroup.add(this.faucetGuideRing);

    // Generous tap target on faucet handle
    const fHitGeo = new THREE.SphereGeometry(0.24, 10, 10);
    this.disposables.push(fHitGeo);
    this.faucetHitMesh = new THREE.Mesh(fHitGeo, invisibleHitMat);
    this.faucetHitMesh.position.set(0, 1.24, 0);
    this.faucetHitMesh.userData = { careToolPart: 'faucet' };
    this.faucetHitMesh.layers.enable(1);
    this.faucetGroup.add(this.faucetHitMesh);

    // Falling vertical water stream from faucet spout down into the can
    const fStreamGeo = new THREE.CylinderGeometry(0.015, 0.021, 0.62, 12);
    fStreamGeo.translate(0, -0.31, 0);
    this.disposables.push(fStreamGeo);
    this.faucetStream = new THREE.Mesh(fStreamGeo, this.pourStreamMat);
    this.faucetStream.position.set(0.36, 1.03, 0);
    this.faucetStream.visible = false;
    this.faucetGroup.add(this.faucetStream);

    this.waterGroup.add(this.faucetGroup);

    // Target placement ring under faucet spout
    const zoneGeo = new THREE.RingGeometry(0.19, 0.225, 36);
    zoneGeo.rotateX(-Math.PI / 2);
    const zoneMat1 = new THREE.MeshBasicMaterial({
      color: 0x99dcff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const zoneMat2 = new THREE.MeshBasicMaterial({
      color: 0xa6e4ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(zoneGeo, zoneMat1, zoneMat2);

    this.faucetZoneRing = new THREE.Mesh(zoneGeo, zoneMat1);
    this.faucetZoneRing.position.set(-1.02, 0.02, 0);
    this.waterGroup.add(this.faucetZoneRing);

    this.potPourZoneRing = new THREE.Mesh(zoneGeo, zoneMat2);
    this.potPourZoneRing.position.set(0.45, 1.38, 0);
    this.waterGroup.add(this.potPourZoneRing);

    // Sculpted Clear-Glass & Brushed-Copper Watering Can (showing real rising/falling water!)
    this.canGroup.position.copy(this.canBasePos);
    this.canGroup.add(this.canVisual);

    const canBaseGeo = new THREE.CylinderGeometry(0.175, 0.19, 0.04, 28);
    const canGlassGeo = new THREE.CylinderGeometry(0.165, 0.178, 0.34, 28, 1, false);
    const canRimGeo = new THREE.TorusGeometry(0.168, 0.012, 10, 28);
    const canWaterGeo = new THREE.CylinderGeometry(0.156, 0.164, 0.30, 24);
    canWaterGeo.translate(0, 0.15, 0);
    const canWaterTopGeo = new THREE.CircleGeometry(0.155, 24);
    canWaterTopGeo.rotateX(-Math.PI / 2);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.165, -0.09, 0),
      new THREE.Vector3(-0.29, -0.02, 0),
      new THREE.Vector3(-0.37, 0.14, 0),
      new THREE.Vector3(-0.42, 0.21, 0),
    ]);
    const canSpoutGeo = new THREE.TubeGeometry(spoutCurve, 22, 0.016, 10, false);
    const roseGeo = new THREE.CylinderGeometry(0.044, 0.018, 0.042, 16);
    roseGeo.rotateZ(Math.PI / 2 + 0.52);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.165, 0.13, 0),
      new THREE.Vector3(0.28, 0.14, 0),
      new THREE.Vector3(0.30, -0.02, 0),
      new THREE.Vector3(0.175, -0.11, 0),
    ]);
    const canHandleGeo = new THREE.TubeGeometry(handleCurve, 22, 0.013, 10, false);
    this.disposables.push(
      canBaseGeo,
      canGlassGeo,
      canRimGeo,
      canWaterGeo,
      canWaterTopGeo,
      canSpoutGeo,
      roseGeo,
      canHandleGeo,
    );

    const canBase = new THREE.Mesh(canBaseGeo, copperMat);
    canBase.position.y = -0.17;
    canBase.castShadow = true;

    const canGlass = new THREE.Mesh(canGlassGeo, glassMat);
    canGlass.position.y = 0.01;
    canGlass.renderOrder = 2;

    const canRim = new THREE.Mesh(canRimGeo, copperMat);
    canRim.rotation.x = Math.PI / 2;
    canRim.position.y = 0.18;

    this.canWaterMesh = new THREE.Mesh(canWaterGeo, waterMat);
    this.canWaterMesh.position.y = -0.145;
    this.canWaterMesh.scale.y = 0.001;
    this.canWaterMesh.visible = false;

    this.canWaterSurface = new THREE.Mesh(canWaterTopGeo, this.pourStreamMat);
    this.canWaterSurface.position.y = -0.14;
    this.canWaterSurface.visible = false;

    const canSpout = new THREE.Mesh(canSpoutGeo, copperMat);
    canSpout.castShadow = true;
    const canRose = new THREE.Mesh(roseGeo, brassMat);
    canRose.position.set(-0.435, 0.222, 0);
    const canHandle = new THREE.Mesh(canHandleGeo, copperMat);
    canHandle.castShadow = true;

    this.canVisual.add(
      canBase,
      this.canWaterMesh,
      this.canWaterSurface,
      canGlass,
      canRim,
      canSpout,
      canRose,
      canHandle,
    );

    // Parabolic pouring water arc attached in world waterGroup (updated when pouring)
    const dummyArc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.3, 0),
      new THREE.Vector3(-0.1, 1.1, 0),
      new THREE.Vector3(-0.15, 0.9, 0),
    ]);
    const arcGeo = new THREE.TubeGeometry(dummyArc, 14, 0.014, 8, false);
    this.disposables.push(arcGeo);
    this.pourStream = new THREE.Mesh(arcGeo, this.pourStreamMat);
    this.pourStream.visible = false;
    this.waterGroup.add(this.pourStream);

    const canHitGeo = new THREE.SphereGeometry(0.32, 10, 10);
    this.disposables.push(canHitGeo);
    this.canHitMesh = new THREE.Mesh(canHitGeo, invisibleHitMat);
    this.canHitMesh.userData = { careToolPart: 'can' };
    this.canHitMesh.layers.enable(1);
    this.canGroup.add(this.canHitMesh);

    this.waterGroup.add(this.canGroup);

    // =========================================================================
    // 2. SOIL CHECK: Walnut-Handle & Brushed-Steel Hand Trowel
    // =========================================================================
    this.soilGroup.visible = false;
    this.group.add(this.soilGroup);

    this.trowelGroup.position.set(0.95, 1.18, 0.35);
    this.trowelGroup.add(this.trowelVisual);

    const tHandleGeo = new THREE.CapsuleGeometry(0.032, 0.22, 8, 14);
    const tFerruleGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.05, 14);
    const tNeckGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.12, 10);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.bezierCurveTo(0.068, 0.03, 0.072, 0.15, 0, 0.24);
    bladeShape.bezierCurveTo(-0.072, 0.15, -0.068, 0.03, 0, 0);
    const tBladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    this.disposables.push(tHandleGeo, tFerruleGeo, tNeckGeo, tBladeGeo);

    const tHandle = new THREE.Mesh(tHandleGeo, walnutMat);
    tHandle.position.y = 0.22;
    tHandle.castShadow = true;
    const tFerrule = new THREE.Mesh(tFerruleGeo, brassMat);
    tFerrule.position.y = 0.095;
    const tNeck = new THREE.Mesh(tNeckGeo, steelMat);
    tNeck.position.set(0, 0.03, 0.02);
    tNeck.rotation.x = 0.28;
    const tBlade = new THREE.Mesh(tBladeGeo, steelMat);
    tBlade.position.set(0, -0.02, 0.035);
    tBlade.rotation.x = Math.PI + 0.18;
    tBlade.castShadow = true;

    this.trowelVisual.add(tHandle, tFerrule, tNeck, tBlade);
    this.trowelVisual.rotation.z = 0.32;

    const tHitGeo = new THREE.SphereGeometry(0.28, 10, 10);
    this.disposables.push(tHitGeo);
    this.trowelHitMesh = new THREE.Mesh(tHitGeo, invisibleHitMat);
    this.trowelHitMesh.position.y = 0.04;
    this.trowelHitMesh.userData = { careToolPart: 'trowel' };
    this.trowelHitMesh.layers.enable(1);
    this.trowelGroup.add(this.trowelHitMesh);

    this.soilGroup.add(this.trowelGroup);

    // =========================================================================
    // 3. LEAF CARE: Vintage Brushed-Brass & Frosted-Glass Misting Atomizer
    // =========================================================================
    this.leafGroup.visible = false;
    this.group.add(this.leafGroup);

    this.misterGroup.position.set(0.95, 1.32, 0.28);
    this.misterGroup.add(this.misterVisual);

    const mBodyGeo = new THREE.SphereGeometry(0.115, 22, 18);
    const mBaseGeo = new THREE.CylinderGeometry(0.088, 0.10, 0.04, 20);
    const mNeckGeo = new THREE.CylinderGeometry(0.032, 0.052, 0.09, 16);
    const mPumpGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.09, 12);
    const mNozzleGeo = new THREE.CylinderGeometry(0.01, 0.018, 0.12, 10);
    mNozzleGeo.rotateZ(Math.PI / 2);
    const mLeverGeo = new THREE.CapsuleGeometry(0.012, 0.075, 6, 8);
    mLeverGeo.rotateZ(Math.PI / 2);
    const sprayConeGeo = new THREE.ConeGeometry(0.14, 0.42, 16, 1, true);
    sprayConeGeo.rotateZ(-Math.PI / 2);
    sprayConeGeo.translate(-0.21, 0, 0);
    const sprayConeMat = new THREE.MeshBasicMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(
      mBodyGeo,
      mBaseGeo,
      mNeckGeo,
      mPumpGeo,
      mNozzleGeo,
      mLeverGeo,
      sprayConeGeo,
      sprayConeMat,
    );

    const mBody = new THREE.Mesh(mBodyGeo, glassMat);
    mBody.scale.set(1, 0.92, 1);
    const mBase = new THREE.Mesh(mBaseGeo, brassMat);
    mBase.position.y = -0.095;
    const mNeck = new THREE.Mesh(mNeckGeo, brassMat);
    mNeck.position.y = 0.115;
    const mPump = new THREE.Mesh(mPumpGeo, brassMat);
    mPump.position.y = 0.18;
    const mNozzle = new THREE.Mesh(mNozzleGeo, brassMat);
    mNozzle.position.set(-0.075, 0.165, 0);
    const mLever = new THREE.Mesh(mLeverGeo, brassMat);
    mLever.position.set(0.06, 0.195, 0);
    mLever.rotation.z = -0.25;

    this.misterSprayCone = new THREE.Mesh(sprayConeGeo, sprayConeMat);
    this.misterSprayCone.position.set(-0.135, 0.165, 0);

    this.misterVisual.add(mBody, mBase, mNeck, mPump, mNozzle, mLever, this.misterSprayCone);

    const mHitGeo = new THREE.SphereGeometry(0.28, 10, 10);
    this.disposables.push(mHitGeo);
    this.misterHitMesh = new THREE.Mesh(mHitGeo, invisibleHitMat);
    this.misterHitMesh.position.y = 0.05;
    this.misterHitMesh.userData = { careToolPart: 'mister' };
    this.misterHitMesh.layers.enable(1);
    this.misterGroup.add(this.misterHitMesh);

    this.leafGroup.add(this.misterGroup);

    // =========================================================================
    // 4. BUD CARE: Slender Rose-Gold & Crystal Botanical Care Brush/Wand
    // =========================================================================
    this.budGroup.visible = false;
    this.group.add(this.budGroup);

    this.brushGroup.position.set(0.88, 1.95, 0.25);
    this.brushGroup.add(this.brushVisual);

    const bShaftGeo = new THREE.CylinderGeometry(0.011, 0.017, 0.56, 14);
    const bFerruleGeo = new THREE.CylinderGeometry(0.017, 0.012, 0.06, 14);
    const bBristleGeo = new THREE.ConeGeometry(0.022, 0.095, 16);
    const bGemGeo = new THREE.OctahedronGeometry(0.026, 0);
    const bristleMat = new THREE.MeshStandardMaterial({
      color: 0xfff0f6,
      roughness: 0.72,
      metalness: 0.0,
      emissive: 0xff9ec9,
      emissiveIntensity: 0.26,
    });
    const tipGlowMat = new THREE.SpriteMaterial({
      map: this.sparkTex,
      color: 0xffcce6,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(bShaftGeo, bFerruleGeo, bBristleGeo, bGemGeo, bristleMat, tipGlowMat);

    const bShaft = new THREE.Mesh(bShaftGeo, roseGoldMat);
    bShaft.position.y = 0.28;
    bShaft.castShadow = true;
    const bFerrule = new THREE.Mesh(bFerruleGeo, brassMat);
    bFerrule.position.y = 0.0;
    const bBristle = new THREE.Mesh(bBristleGeo, bristleMat);
    bBristle.position.y = -0.072;
    bBristle.rotation.x = Math.PI;
    const bGem = new THREE.Mesh(bGemGeo, bristleMat);
    bGem.position.y = 0.58;

    this.brushTipGlow = new THREE.Sprite(tipGlowMat);
    this.brushTipGlow.position.y = -0.10;
    this.brushTipGlow.scale.setScalar(0.18);

    this.brushVisual.add(bShaft, bFerrule, bBristle, bGem, this.brushTipGlow);
    this.brushVisual.rotation.z = -0.42;

    const bHitGeo = new THREE.SphereGeometry(0.28, 10, 10);
    this.disposables.push(bHitGeo);
    this.brushHitMesh = new THREE.Mesh(bHitGeo, invisibleHitMat);
    this.brushHitMesh.position.y = 0.08;
    this.brushHitMesh.userData = { careToolPart: 'brush' };
    this.brushHitMesh.layers.enable(1);
    this.brushGroup.add(this.brushHitMesh);

    this.budGroup.add(this.brushGroup);

    // --- Shared target rings group ---
    this.targetRingGeo = new THREE.RingGeometry(0.085, 0.115, 28);
    this.disposables.push(this.targetRingGeo);
    this.group.add(this.targetsGroup);

    // --- Pooled lightweight burst particles ---
    for (let i = 0; i < this.burstMax; i++) {
      this.burstPool.push({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
      });
      this.burstPos[i * 3 + 1] = -10;
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPos, 3));
    this.burstMat = new THREE.PointsMaterial({
      map: this.dropTex,
      size: 0.055,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.burstPoints = new THREE.Points(bGeo, this.burstMat);
    this.burstPoints.frustumCulled = false;
    this.disposables.push(bGeo, this.burstMat);
    this.group.add(this.burstPoints);
  }

  public getActiveTask(): CareTaskId | null {
    return this.activeTask;
  }

  public isDragging(): boolean {
    return this.isDraggingTool;
  }

  private emitHint(text: string | null, progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    if (text === this.lastHintText && Math.abs(clamped - this.lastHintProgress) < 0.02) {
      return;
    }
    this.lastHintText = text;
    this.lastHintProgress = clamped;
    this.onHint({ taskId: this.activeTask, text, progress: clamped });
  }

  private clearTargets(): void {
    for (const t of this.targets) {
      this.targetsGroup.remove(t.ring);
      (t.ring.material as THREE.Material).dispose();
    }
    this.targets = [];
  }

  private spawnParticles(origin: THREE.Vector3, count: number, spread: number, vy: number, kind: 'water' | 'soil' | 'spark'): void {
    this.burstMat.map = kind === 'water' ? this.dropTex : kind === 'soil' ? this.dustTex : this.sparkTex;
    this.burstMat.size = kind === 'soil' ? 0.048 : kind === 'water' ? 0.046 : 0.062;
    this.burstMat.blending = kind === 'soil' ? THREE.NormalBlending : THREE.AdditiveBlending;

    let spawned = 0;
    for (const p of this.burstPool) {
      if (p.life > 0) continue;
      p.pos.copy(origin);
      p.vel.set(
        (Math.random() - 0.5) * spread,
        vy * (0.65 + Math.random() * 0.7),
        (Math.random() - 0.5) * spread,
      );
      p.life = 0.001;
      p.maxLife = 0.45 + Math.random() * 0.35;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public startTask(
    taskId: CareTaskId,
    leafTargets: THREE.Vector3[],
    budTargets: THREE.Vector3[],
  ): void {
    this.cancel(false);
    this.activeTask = taskId;
    this.waterGroup.visible = false;
    this.soilGroup.visible = false;
    this.leafGroup.visible = false;
    this.budGroup.visible = false;
    this.clearTargets();

    if (taskId === 'water') {
      this.waterGroup.visible = true;
      this.waterStage = 'move_to_faucet';
      this.waterLevel = 0;
      this.faucetOpenAngle = 0;
      this.faucetTargetAngle = 0;
      this.canTilt = 0;
      this.canBasePos.set(1.12, 0.21, 0);
      this.canGroup.position.copy(this.canBasePos);
      this.canVisual.rotation.set(0, 0, 0);
      this.faucetStream.visible = false;
      this.pourStream.visible = false;
      this.canWaterMesh.visible = false;
      this.canWaterSurface.visible = false;
      this.faucetZoneRing.visible = true;
      (this.faucetZoneRing.material as THREE.MeshBasicMaterial).opacity = 0.72;
      (this.potPourZoneRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
      (this.faucetGuideRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
      this.emitHint('Sulama kabını musluğun altına sürükle', 0.05);
    } else if (taskId === 'soil') {
      this.soilGroup.visible = true;
      this.trowelGroup.position.set(0.95, 1.18, 0.32);
      const spots = [
        new THREE.Vector3(-0.28, soilHeightAt(-0.28, 0.14) + 0.025, 0.14),
        new THREE.Vector3(0.26, soilHeightAt(0.26, 0.16) + 0.025, 0.16),
        new THREE.Vector3(0.02, soilHeightAt(0.02, -0.26) + 0.025, -0.26),
      ];
      spots.forEach((pt) => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xe6b97d,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(this.targetRingGeo, mat);
        ring.position.copy(pt);
        ring.rotation.x = -Math.PI / 2;
        this.targetsGroup.add(ring);
        this.targets.push({ worldPos: pt, ring, done: false, progress: 0 });
      });
      this.emitHint('Kürek ucuyla işaretli toprak bölgelerini havalandır', 0);
    } else if (taskId === 'leaf') {
      this.leafGroup.visible = true;
      const first = leafTargets[0] ?? new THREE.Vector3(0.3, 1.35, 0.2);
      this.misterGroup.position.set(first.x + 0.65, Math.max(1.05, first.y), first.z + 0.25);
      leafTargets.forEach((pt) => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xaee8c4,
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(this.targetRingGeo, mat);
        ring.position.copy(pt);
        this.targetsGroup.add(ring);
        this.targets.push({ worldPos: pt, ring, done: false, progress: 0 });
      });
      this.emitHint('Püskürtücüyü işaretli yapraklara yaklaştır', 0);
    } else if (taskId === 'bud') {
      this.budGroup.visible = true;
      const first = budTargets[0] ?? new THREE.Vector3(0, 2.25, 0);
      this.brushGroup.position.set(first.x + 0.65, first.y + 0.05, first.z + 0.28);
      budTargets.forEach((pt) => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffb3d6,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(this.targetRingGeo, mat);
        ring.position.copy(pt);
        this.targetsGroup.add(ring);
        this.targets.push({ worldPos: pt, ring, done: false, progress: 0 });
      });
      this.emitHint('Fırçayı işaretli tomurcuklara nazikçe değdir', 0);
    }
  }

  public cancel(clearHint = true): void {
    this.activeTask = null;
    this.isDraggingTool = false;
    this.waterGroup.visible = false;
    this.soilGroup.visible = false;
    this.leafGroup.visible = false;
    this.budGroup.visible = false;
    this.faucetStream.visible = false;
    this.pourStream.visible = false;
    this.clearTargets();
    if (clearHint) {
      this.lastHintText = null;
      this.lastHintProgress = -1;
      this.onHint({ taskId: null, text: null, progress: 0 });
    }
  }

  private getActiveHitMeshes(): THREE.Mesh[] {
    if (this.activeTask === 'water') return [this.faucetHitMesh, this.canHitMesh];
    if (this.activeTask === 'soil') return [this.trowelHitMesh];
    if (this.activeTask === 'leaf') return [this.misterHitMesh];
    if (this.activeTask === 'bud') return [this.brushHitMesh];
    return [];
  }

  private getActiveToolGroup(): THREE.Group | null {
    if (this.activeTask === 'water') return this.canGroup;
    if (this.activeTask === 'soil') return this.trowelGroup;
    if (this.activeTask === 'leaf') return this.misterGroup;
    if (this.activeTask === 'bud') return this.brushGroup;
    return null;
  }

  public handlePointerDown(raycaster: THREE.Raycaster, camera: THREE.Camera): boolean {
    if (!this.activeTask) return false;

    const hits = raycaster.intersectObjects(this.getActiveHitMeshes(), false);
    if (hits.length === 0) return false;

    const part = hits[0].object.userData.careToolPart as string;

    // Direct tap/click on the brass faucet handle toggles filling!
    if (part === 'faucet' && this.activeTask === 'water') {
      if (this.waterStage === 'open_faucet') {
        this.waterStage = 'filling';
        this.faucetTargetAngle = Math.PI / 2;
        this.faucetStream.visible = true;
        this.onEffectPulse?.('faucet');
        this.emitHint('Sulama kabı doluyor…', 0.28);
        return true;
      }
      if (this.waterStage === 'move_to_faucet') {
        this.emitHint('Önce boş sulama kabını musluğun altına getir', 0.08);
        return true;
      }
      return true;
    }

    const toolGroup = this.getActiveToolGroup();
    if (!toolGroup) return false;

    if (this.activeTask === 'water' && this.waterStage === 'filling') {
      // Wait for glass can to finish filling before dragging away
      return true;
    }

    this.isDraggingTool = true;
    if (this.activeTask === 'water') {
      // Use clean Z=0 vertical plane so faucet & pot line up effortlessly
      this.activeDragPlane.set(new THREE.Vector3(0, 0, 1), 0);
    } else {
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 0.01) camDir.set(0, 0, -1);
      camDir.normalize();
      this.activeDragPlane.setFromNormalAndCoplanarPoint(camDir, toolGroup.position);
    }

    if (raycaster.ray.intersectPlane(this.activeDragPlane, this._hit)) {
      this.dragOffset.copy(toolGroup.position).sub(this._hit);
    } else {
      this.dragOffset.set(0, 0, 0);
    }
    document.body.style.cursor = 'grabbing';
    return true;
  }

  public handlePointerMove(raycaster: THREE.Raycaster): boolean {
    if (!this.isDraggingTool || !this.activeTask) return false;
    const toolGroup = this.getActiveToolGroup();
    if (!toolGroup) return false;

    if (!raycaster.ray.intersectPlane(this.activeDragPlane, this._hit)) {
      return true;
    }

    const targetPos = this._tmpV.copy(this._hit).add(this.dragOffset);

    if (this.activeTask === 'water') {
      targetPos.x = THREE.MathUtils.clamp(targetPos.x, -1.22, 1.38);
      targetPos.y = THREE.MathUtils.clamp(targetPos.y, 0.21, 1.78);
      targetPos.z = 0;
      // Avoid clipping directly into the solid ceramic pot wall when low
      if (targetPos.y < 1.05 && Math.abs(targetPos.x) < 0.72) {
        targetPos.y = 1.05;
      }
      toolGroup.position.copy(targetPos);
    } else if (this.activeTask === 'soil') {
      targetPos.x = THREE.MathUtils.clamp(targetPos.x, -1.15, 1.15);
      targetPos.y = THREE.MathUtils.clamp(targetPos.y, SOIL_SURFACE_Y - 0.02, 1.85);
      targetPos.z = THREE.MathUtils.clamp(targetPos.z, -0.58, 0.85);
      toolGroup.position.copy(targetPos);
    } else if (this.activeTask === 'leaf') {
      targetPos.x = THREE.MathUtils.clamp(targetPos.x, -1.25, 1.25);
      targetPos.y = THREE.MathUtils.clamp(targetPos.y, 0.65, 2.55);
      targetPos.z = THREE.MathUtils.clamp(targetPos.z, -0.95, 0.95);
      toolGroup.position.copy(targetPos);
    } else if (this.activeTask === 'bud') {
      targetPos.x = THREE.MathUtils.clamp(targetPos.x, -1.15, 1.15);
      targetPos.y = THREE.MathUtils.clamp(targetPos.y, 1.05, 3.35);
      targetPos.z = THREE.MathUtils.clamp(targetPos.z, -0.95, 0.95);
      toolGroup.position.copy(targetPos);
    }

    return true;
  }

  public handlePointerUp(): boolean {
    if (!this.isDraggingTool) return false;
    this.isDraggingTool = false;
    document.body.style.cursor = 'default';

    if (this.activeTask === 'water' && this.waterStage === 'move_to_faucet') {
      const distX = Math.abs(this.canGroup.position.x - this.faucetSpoutPos.x);
      if (distX < 0.34 && this.canGroup.position.y < 0.72) {
        // Snap gently right beneath the brass faucet spout
        this.canGroup.position.set(this.faucetSpoutPos.x, 0.21, 0);
        this.waterStage = 'open_faucet';
        this.faucetZoneRing.visible = false;
        this.emitHint('Şimdi musluğa dokunarak suyu aç', 0.22);
      }
    }
    return true;
  }

  private completeActiveTask(): void {
    const doneId = this.activeTask;
    if (!doneId) return;
    this.cancel(true);
    this.onComplete(doneId);
  }

  public update(dt: number, elapsed: number, camera: THREE.Camera): CareToolUpdateResult {
    this.soilStirImpulse = Math.max(0, this.soilStirImpulse - dt * 2.2);
    this.soilWetnessBoost = Math.max(0, this.soilWetnessBoost - dt * 0.4);
    this.leafBounceImpulse = Math.max(0, this.leafBounceImpulse - dt * 2.8);
    this.budGlowImpulse = Math.max(0, this.budGlowImpulse - dt * 1.9);
    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);

    // Update target rings facing camera & gentle breathing pulse
    for (const t of this.targets) {
      if (t.done) {
        t.ring.visible = false;
        continue;
      }
      t.ring.visible = true;
      const pulse = 1.0 + Math.sin(elapsed * 4.2) * 0.14;
      t.ring.scale.setScalar(pulse * (1 - t.progress * 0.35));
      if (this.activeTask !== 'soil') {
        t.ring.quaternion.copy(camera.quaternion);
      }
    }

    // Update WATERING interactive state machine
    if (this.activeTask === 'water') {
      this.faucetOpenAngle = THREE.MathUtils.damp(this.faucetOpenAngle, this.faucetTargetAngle, 8, dt);
      this.faucetHandle.rotation.y = this.faucetOpenAngle;

      // Update real 3D visible water cylinder inside the clear glass watering can
      const hasWater = this.waterLevel > 0.008;
      this.canWaterMesh.visible = hasWater;
      this.canWaterSurface.visible = hasWater;
      if (hasWater) {
        this.canWaterMesh.scale.y = Math.max(0.01, this.waterLevel);
        this.canWaterSurface.position.y = -0.145 + this.waterLevel * 0.30;
      }

      if (this.waterStage === 'move_to_faucet') {
        const s = 1 + Math.sin(elapsed * 3.6) * 0.09;
        this.faucetZoneRing.scale.setScalar(s);
        const distX = Math.abs(this.canGroup.position.x - this.faucetSpoutPos.x);
        if (!this.isDraggingTool && distX < 0.32 && this.canGroup.position.y < 0.72) {
          this.canGroup.position.set(this.faucetSpoutPos.x, 0.21, 0);
          this.waterStage = 'open_faucet';
          this.faucetZoneRing.visible = false;
          this.emitHint('Şimdi musluğa dokunarak suyu aç', 0.22);
        }
      } else if (this.waterStage === 'open_faucet') {
        const gMat = this.faucetGuideRing.material as THREE.MeshBasicMaterial;
        gMat.opacity = 0.45 + Math.sin(elapsed * 5.0) * 0.35;
        this.faucetGuideRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.12);
      } else if (this.waterStage === 'filling') {
        (this.faucetGuideRing.material as THREE.MeshBasicMaterial).opacity = 0;
        this.waterLevel = Math.min(1, this.waterLevel + dt * 0.42);
        this.faucetStream.visible = true;
        this.faucetStream.scale.x = 0.92 + Math.sin(elapsed * 26) * 0.1;
        this.faucetStream.scale.z = 0.92 + Math.cos(elapsed * 26) * 0.1;
        this.spawnParticles(
          this._tmpV.set(this.faucetSpoutPos.x, 0.07 + this.waterLevel * 0.28, 0),
          2,
          0.35,
          0.9,
          'water',
        );
        this.emitHint('Sulama kabı doluyor…', 0.25 + this.waterLevel * 0.30);

        if (this.waterLevel >= 1.0) {
          this.faucetTargetAngle = 0;
          this.faucetStream.visible = false;
          this.waterStage = 'move_to_pot';
          (this.potPourZoneRing.material as THREE.MeshBasicMaterial).opacity = 0.72;
          this.emitHint('Dolu kabı lilyum saksısının üzerine sürükle', 0.58);
        }
      } else if (this.waterStage === 'move_to_pot' || this.waterStage === 'pouring') {
        const pMat = this.potPourZoneRing.material as THREE.MeshBasicMaterial;
        pMat.opacity = this.waterStage === 'move_to_pot' ? 0.45 + Math.sin(elapsed * 3.8) * 0.25 : 0.0;
        this.potPourZoneRing.scale.setScalar(1 + Math.sin(elapsed * 3.4) * 0.08);

        const overPot =
          Math.abs(this.canGroup.position.x - 0.32) < 0.62 &&
          this.canGroup.position.y > 1.06 &&
          this.canGroup.position.y < 1.85;

        if (overPot) {
          this.waterStage = 'pouring';
          this.canTilt = THREE.MathUtils.damp(this.canTilt, 0.68, 5.5, dt);
          this.canVisual.rotation.z = this.canTilt;

          // Compute exact rose nozzle world position for realistic parabolic water stream
          const nozzleLocal = this._tmpV.set(-0.44, 0.22, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), this.canTilt);
          const nozzleWorld = nozzleLocal.add(this.canGroup.position);
          const soilHit = this._tmpV2.set(
            THREE.MathUtils.clamp(nozzleWorld.x - 0.14, -0.34, 0.34),
            soilHeightAt(0, 0),
            0,
          );
          const midPt = new THREE.Vector3(
            THREE.MathUtils.lerp(nozzleWorld.x, soilHit.x, 0.45),
            Math.max(nozzleWorld.y, soilHit.y) + 0.05,
            0,
          );

          const curve = new THREE.CatmullRomCurve3([nozzleWorld.clone(), midPt, soilHit.clone()]);
          const newGeo = new THREE.TubeGeometry(curve, 16, 0.015, 8, false);
          this.pourStream.geometry.dispose();
          this.pourStream.geometry = newGeo;
          this.pourStream.visible = true;

          this.waterLevel = Math.max(0, this.waterLevel - dt * 0.40);
          this.soilWetnessBoost = Math.min(1, this.soilWetnessBoost + dt * 1.4);
          this.spawnParticles(soilHit, 2, 0.55, 0.72, 'water');
          if (this.pulseCooldown <= 0) {
            this.onEffectPulse?.('pour');
            this.pulseCooldown = 0.62;
          }
          this.emitHint('Lilyum sulanıyor…', 0.60 + (1 - this.waterLevel) * 0.40);

          if (this.waterLevel <= 0.01) {
            this.pourStream.visible = false;
            this.waterStage = 'done';
            this.completeActiveTask();
          }
        } else {
          this.waterStage = 'move_to_pot';
          this.canTilt = THREE.MathUtils.damp(this.canTilt, 0, 6, dt);
          this.canVisual.rotation.z = this.canTilt;
          this.pourStream.visible = false;
        }
      }
    }

    const isToolOverTarget = (toolTip: THREE.Vector3, targetPos: THREE.Vector3, max3D: number, maxNdc: number): boolean => {
      if (toolTip.distanceTo(targetPos) < max3D) return true;
      const p1 = this._tmpV2.copy(toolTip).project(camera);
      const p2 = targetPos.clone().project(camera);
      if (p1.z < -1 || p1.z > 1 || p2.z < -1 || p2.z > 1) return false;
      const dx = p1.x - p2.x;
      const dy = p1.y - p2.y;
      return Math.hypot(dx, dy) < maxNdc;
    };

    // Update SOIL TROWEL target check
    if (this.activeTask === 'soil') {
      const tipWorld = this._tmpV.set(0.08, -0.22, 0.02).add(this.trowelGroup.position);
      let completed = 0;
      for (const t of this.targets) {
        if (t.done) {
          completed++;
          continue;
        }
        if (isToolOverTarget(tipWorld, t.worldPos, 0.34, 0.14)) {
          t.progress = Math.min(1, t.progress + dt * 2.2);
          this.soilStirImpulse = 1.0;
          this.trowelVisual.rotation.z = 0.32 + Math.sin(elapsed * 18) * 0.22;
          this.spawnParticles(t.worldPos, 2, 0.45, 0.85, 'soil');
          if (this.pulseCooldown <= 0) {
            this.onEffectPulse?.('soil');
            this.pulseCooldown = 0.55;
          }
          if (t.progress >= 1) {
            t.done = true;
            completed++;
          }
        }
      }
      this.emitHint(
        completed < this.targets.length
          ? `Toprağı havalandır (${completed}/${this.targets.length})`
          : 'Toprak hazır!',
        completed / Math.max(1, this.targets.length),
      );
      if (completed === this.targets.length && this.targets.length > 0) {
        this.completeActiveTask();
      }
    }

    // Update LEAF MISTER target check
    if (this.activeTask === 'leaf') {
      const nozzleWorld = this._tmpV.set(-0.14, 0.165, 0).add(this.misterGroup.position);
      let sprayingNow = false;
      let completed = 0;

      for (const t of this.targets) {
        if (t.done) {
          completed++;
          continue;
        }
        if (isToolOverTarget(nozzleWorld, t.worldPos, 0.48, 0.16)) {
          sprayingNow = true;
          t.progress = Math.min(1, t.progress + dt * 2.4);
          this.leafBounceImpulse = 1.0;
          this.spawnParticles(t.worldPos, 2, 0.35, 0.32, 'water');
          if (this.pulseCooldown <= 0) {
            this.onEffectPulse?.('mist');
            this.pulseCooldown = 0.52;
          }
          if (t.progress >= 1) {
            t.done = true;
            completed++;
          }
        }
      }

      this.sprayTimer = sprayingNow ? Math.min(1, this.sprayTimer + dt * 7) : Math.max(0, this.sprayTimer - dt * 5);
      (this.misterSprayCone.material as THREE.MeshBasicMaterial).opacity = this.sprayTimer * 0.34;
      this.emitHint(
        completed < this.targets.length
          ? `Yaprakları nemlendir (${completed}/${this.targets.length})`
          : 'Yapraklar tazelendi!',
        completed / Math.max(1, this.targets.length),
      );
      if (completed === this.targets.length && this.targets.length > 0) {
        this.completeActiveTask();
      }
    }

    // Update BUD BRUSH target check
    if (this.activeTask === 'bud') {
      const tipWorld = this._tmpV.set(-0.04, -0.10, 0).add(this.brushGroup.position);
      let completed = 0;
      for (const t of this.targets) {
        if (t.done) {
          completed++;
          continue;
        }
        if (isToolOverTarget(tipWorld, t.worldPos, 0.38, 0.15)) {
          t.progress = Math.min(1, t.progress + dt * 2.2);
          this.budGlowImpulse = 1.0;
          this.brushVisual.rotation.z = -0.42 + Math.sin(elapsed * 14) * 0.14;
          this.spawnParticles(t.worldPos, 3, 0.42, 0.65, 'spark');
          if (this.pulseCooldown <= 0) {
            this.onEffectPulse?.('brush');
            this.pulseCooldown = 0.65;
          }
          if (t.progress >= 1) {
            t.done = true;
            completed++;
          }
        }
      }
      this.brushTipGlow.scale.setScalar(0.16 + Math.sin(elapsed * 4.5) * 0.04 + this.budGlowImpulse * 0.08);
      this.emitHint(
        completed < this.targets.length
          ? `Tomurcuklara bakım yap (${completed}/${this.targets.length})`
          : 'Tomurcuklar ışıldıyor!',
        completed / Math.max(1, this.targets.length),
      );
      if (completed === this.targets.length && this.targets.length > 0) {
        this.completeActiveTask();
      }
    }

    // Update pooled burst particles
    let anyAlive = false;
    for (let i = 0; i < this.burstPool.length; i++) {
      const p = this.burstPool[i];
      if (p.life <= 0) continue;
      anyAlive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.life = 0;
        this.burstPos[i * 3 + 1] = -10;
        continue;
      }
      p.vel.y -= 2.2 * dt;
      p.pos.addScaledVector(p.vel, dt);
      this.burstPos[i * 3] = p.pos.x;
      this.burstPos[i * 3 + 1] = p.pos.y;
      this.burstPos[i * 3 + 2] = p.pos.z;
    }
    if (anyAlive) {
      (this.burstPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    return {
      soilStirImpulse: this.soilStirImpulse,
      soilWetnessBoost: this.soilWetnessBoost,
      leafBounceImpulse: this.leafBounceImpulse,
      budGlowImpulse: this.budGlowImpulse,
    };
  }

  public dispose(): void {
    this.clearTargets();
    this.pourStream.geometry.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
