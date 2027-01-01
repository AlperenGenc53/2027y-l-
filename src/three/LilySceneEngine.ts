import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  GARDEN_CONFIG,
  ORNAMENT_IDS,
  type CareTaskId,
  type DayNumber,
  type OrnamentId,
} from '../config/gardenConfig';
import type { GardenState, OrnamentsMap } from '../types/garden';
import { CareAnimationController } from './careAnimations';
import { CareToolController, type CareToolHint } from './careTools';
import { LilyPlant } from './lilyPlant';
import {
  createOrnamentMesh,
  positionOrnamentOnPot,
  type OrnamentMeshHandle,
} from './ornaments';
import { createPotAndSoil, type PotBundle } from './potGeometry';

export interface SceneCallbacks {
  onCareClick: (taskId: CareTaskId) => void;
  onCareTaskComplete?: (taskId: CareTaskId) => void;
  onToolHint?: (hint: CareToolHint) => void;
  onToolSoundPulse?: (kind: 'faucet' | 'pour' | 'soil' | 'mist' | 'brush') => void;
  onOrnamentDrop: (id: OrnamentId, theta: number, y: number, placed: boolean) => void;
  onFinaleProgress: (progress: number, active: boolean) => void;
  onFinaleComplete: () => void;
  onHoverOrnamentChange: (id: OrnamentId | null) => void;
  onDragStateChange?: (draggingId: OrnamentId | null, overPot: boolean) => void;
  onContextLost?: (lost: boolean) => void;
}

const DEFAULT_CAM_BY_DAY: Record<DayNumber, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  1: { pos: new THREE.Vector3(0.0, 1.50, 3.30), target: new THREE.Vector3(0, 0.85, 0) },
  2: { pos: new THREE.Vector3(0.0, 1.88, 4.10), target: new THREE.Vector3(0, 1.25, 0) },
  3: { pos: new THREE.Vector3(0.0, 2.22, 4.95), target: new THREE.Vector3(0, 1.65, 0) },
  4: { pos: new THREE.Vector3(0.0, 2.38, 5.25), target: new THREE.Vector3(0, 1.78, 0) },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LilySceneEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: SceneCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  private readonly pot: PotBundle;
  private readonly lily: LilyPlant;
  private readonly careFx: CareAnimationController;
  private readonly careTools: CareToolController;
  private readonly bloomFillLight: THREE.PointLight;
  private readonly ornaments = new Map<OrnamentId, OrnamentMeshHandle>();
  private readonly ornamentHitMeshes: THREE.Mesh[] = [];
  private readonly placementOrder = new Map<OrnamentId, number>();

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private draggingOrnament: OrnamentId | null = null;
  private draggingFromTray = false;
  private dragOverPot = false;
  private hoveredOrnament: OrnamentId | null = null;
  private lastDragTheta = 1.57;
  private lastDragY = 0.58;
  private lastHoverRaycast = 0;

  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private finaleTime = -1;
  private finaleActive = false;
  private currentDay: DayNumber = 1;
  private soilWateredToday = false;
  private currentWetness = 0;
  private bloomPlayed = false;

  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private elapsed = 0;
  private lastReportedProgress = -1;

  private readonly _camPos = new THREE.Vector3();
  private readonly _camTarget = new THREE.Vector3();
  private readonly _apexTmp = new THREE.Vector3();
  private readonly _drySoilCol = new THREE.Color(0xcab9ab);
  private readonly _wetSoilCol = new THREE.Color(0x6d574a);

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0e1015');

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 45);
    this.camera.position.copy(DEFAULT_CAM_BY_DAY[1].pos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    // Balanced warm/cool natural studio lighting rig
    const hemi = new THREE.HemisphereLight(0xdbe7ff, 0x3b2c25, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 2.45);
    keyLight.position.set(3.8, 6.4, 4.4);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const sd = 2.8;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc9dbfa, 0.85);
    fillLight.position.set(-4.2, 3.0, 2.8);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffdeed, 1.25);
    rimLight.position.set(-1.4, 4.4, -4.6);
    this.scene.add(rimLight);

    this.bloomFillLight = new THREE.PointLight(0xffb8d9, 0, 6.0, 1.7);
    this.bloomFillLight.position.set(0, 3.0, 0.75);
    this.scene.add(this.bloomFillLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.pot = createPotAndSoil(maxAniso);
    this.scene.add(this.pot.group);

    this.lily = new LilyPlant(maxAniso);
    this.scene.add(this.lily.group);

    this.careFx = new CareAnimationController();
    this.scene.add(this.careFx.group);

    this.careTools = new CareToolController({
      onHint: (hint) => this.callbacks.onToolHint?.(hint),
      onComplete: (taskId) => {
        this.playCareAnimation(taskId);
        this.callbacks.onCareTaskComplete?.(taskId);
        this.resetCamera();
      },
      onEffectPulse: (kind) => this.callbacks.onToolSoundPulse?.(kind),
    });
    this.scene.add(this.careTools.group);

    ORNAMENT_IDS.forEach((id, i) => {
      const handle = createOrnamentMesh(id);
      handle.group.visible = false;
      this.ornaments.set(id, handle);
      this.ornamentHitMeshes.push(handle.hitProxy);
      this.placementOrder.set(id, i);
      this.scene.add(handle.group);
    });

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 1.45;
    this.controls.maxDistance = 8.4;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.6;
    this.controls.target.copy(DEFAULT_CAM_BY_DAY[1].target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });

    this.raycaster.layers.set(1);

    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameTime = performance.now();
    this.tick();
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown, true);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
    window.addEventListener('resize', this.handleResize);
  }

  private updatePointerNdcFromCoords(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private stackOffsetFor(id: OrnamentId): number {
    // Tiny deterministic outward nudge so overlapping/stacked ornaments never Z-fight
    return (this.placementOrder.get(id) ?? 0) * 0.0028;
  }

  /**
   * Starts dragging an unplaced (or placed) ornament from the UI tray directly onto the 3D pot.
   */
  public startTrayDrag(id: OrnamentId, clientX: number, clientY: number): void {
    const handle = this.ornaments.get(id);
    if (!handle) return;

    this.draggingOrnament = id;
    this.draggingFromTray = true;
    this.dragOverPot = false;
    this.controls.enabled = false;
    (handle.hoverRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
    handle.popScale.target = 1.18;
    document.body.style.cursor = 'grabbing';

    // Immediately project onto pot wall if pointer already hovers it
    this.projectDragPoint(clientX, clientY);
    this.callbacks.onDragStateChange?.(id, this.dragOverPot);
  }

  private projectDragPoint(clientX: number, clientY: number): boolean {
    if (!this.draggingOrnament) return false;
    this.updatePointerNdcFromCoords(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const wallHits = this.raycaster.intersectObject(this.pot.potBodyMesh, false);
    const handle = this.ornaments.get(this.draggingOrnament);

    if (wallHits.length > 0 && handle) {
      const pt = wallHits[0].point;
      const theta = Math.atan2(pt.z, pt.x);
      const y = Math.max(
        GARDEN_CONFIG.ORNAMENT_BOUNDS.minY,
        Math.min(GARDEN_CONFIG.ORNAMENT_BOUNDS.maxY, pt.y),
      );
      this.lastDragTheta = theta;
      this.lastDragY = y;
      this.dragOverPot = true;
      handle.group.visible = true;
      positionOrnamentOnPot(handle.group, theta, y, this.stackOffsetFor(this.draggingOrnament));
      return true;
    }

    if (this.draggingFromTray && handle) {
      this.dragOverPot = false;
      handle.group.visible = false;
    }
    return false;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.updatePointerNdcFromCoords(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Priority 1: Active interactive 3D care tool (faucet handle, watering can, trowel, mister, brush)
    if (this.careTools.getActiveTask()) {
      if (this.careTools.handlePointerDown(this.raycaster, this.camera)) {
        this.controls.enabled = false;
        return;
      }
    }

    // Priority 2: Placed pot ornaments (drag to reposition)
    const visibleHits = this.ornamentHitMeshes.filter((m) => m.parent?.visible);
    const oHits = this.raycaster.intersectObjects(visibleHits, false);
    if (oHits.length > 0) {
      const id = oHits[0].object.userData.ornamentId as OrnamentId;
      this.draggingOrnament = id;
      this.draggingFromTray = false;
      this.dragOverPot = true;
      this.controls.enabled = false;
      const handle = this.ornaments.get(id);
      if (handle) {
        (handle.hoverRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
        handle.popScale.target = 1.18;
        this.lastDragTheta = Math.atan2(handle.group.position.z, handle.group.position.x);
        this.lastDragY = handle.group.position.y;
      }
      document.body.style.cursor = 'grabbing';
      this.callbacks.onDragStateChange?.(id, true);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.careTools.isDragging()) {
      this.updatePointerNdcFromCoords(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      this.careTools.handlePointerMove(this.raycaster);
      return;
    }

    if (this.draggingOrnament) {
      const over = this.projectDragPoint(e.clientX, e.clientY);
      this.callbacks.onDragStateChange?.(this.draggingOrnament, over);
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycast < 48) return;
    this.lastHoverRaycast = now;

    this.updatePointerNdcFromCoords(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const visibleHits = this.ornamentHitMeshes.filter((m) => m.parent?.visible);
    const oHits = this.raycaster.intersectObjects(visibleHits, false);
    const nextHover = oHits.length > 0 ? (oHits[0].object.userData.ornamentId as OrnamentId) : null;

    if (nextHover !== this.hoveredOrnament) {
      if (this.hoveredOrnament) {
        const prev = this.ornaments.get(this.hoveredOrnament);
        if (prev) {
          (prev.hoverRing.material as THREE.MeshBasicMaterial).opacity = 0;
          prev.popScale.target = 1.0;
        }
      }
      this.hoveredOrnament = nextHover;
      if (nextHover) {
        const curr = this.ornaments.get(nextHover);
        if (curr) {
          (curr.hoverRing.material as THREE.MeshBasicMaterial).opacity = 0.52;
          curr.popScale.target = 1.12;
        }
        document.body.style.cursor = 'grab';
      } else {
        document.body.style.cursor = 'default';
      }
      this.callbacks.onHoverOrnamentChange(nextHover);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.careTools.getActiveTask()) {
      if (this.careTools.handlePointerUp()) {
        this.controls.enabled = true;
        return;
      }
      this.controls.enabled = true;
    }

    if (this.draggingOrnament) {
      const id = this.draggingOrnament;
      const fromTray = this.draggingFromTray;
      const placed = fromTray ? this.dragOverPot : true;

      const handle = this.ornaments.get(id);
      if (handle) {
        (handle.hoverRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
        handle.popScale.target = 1.0;
        if (fromTray && !placed) {
          handle.group.visible = false;
        }
      }
      this.draggingOrnament = null;
      this.draggingFromTray = false;
      this.dragOverPot = false;
      this.controls.enabled = true;
      document.body.style.cursor = 'default';
      this.callbacks.onDragStateChange?.(null, false);

      if (placed) {
        this.callbacks.onOrnamentDrop(id, this.lastDragTheta, this.lastDragY, true);
      }
      return;
    }

    // Do not open another care tool via canvas click while one is already active
    if (this.careTools.getActiveTask()) return;

    // Only process canvas clicks that started directly on the WebGL canvas
    if (e.target !== this.renderer.domElement) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 7) return;

    this.updatePointerNdcFromCoords(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const budHits = this.raycaster.intersectObjects(this.lily.budHitMeshes, false);
    if (budHits.length > 0 && this.currentDay >= 3) {
      this.callbacks.onCareClick('bud');
      return;
    }

    const leafHits = this.raycaster.intersectObjects(this.lily.leafHitMeshes, false);
    if (leafHits.length > 0) {
      this.callbacks.onCareClick('leaf');
      return;
    }

    const soilHits = this.raycaster.intersectObject(this.pot.soilMesh, false);
    if (soilHits.length > 0) {
      this.callbacks.onCareClick(this.soilWateredToday ? 'soil' : 'water');
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost?.(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public syncGardenState(state: GardenState, instant = false): void {
    const dayChanged = state.currentDay !== this.currentDay;
    this.currentDay = state.currentDay;
    this.soilWateredToday = state.dayTasks.water;
    this.bloomPlayed = state.bloomPlayed;

    this.lily.setDayStage(state.currentDay, instant);
    this.syncOrnaments(state.ornaments, instant);

    if (dayChanged && !this.finaleActive) {
      const preset = DEFAULT_CAM_BY_DAY[state.currentDay];
      if (instant) {
        this.camera.position.copy(preset.pos);
        this.controls.target.copy(preset.target);
        this.controls.update();
      } else {
        this.camGoalPos = preset.pos.clone();
        this.camGoalTarget = preset.target.clone();
      }
    }
  }

  public syncOrnaments(map: OrnamentsMap, instant = false): void {
    for (const id of ORNAMENT_IDS) {
      const handle = this.ornaments.get(id);
      const data = map[id];
      if (!handle || !data) continue;

      if (id === this.draggingOrnament) continue;

      const shouldShow = data.earned && data.placed;
      const wasVisible = handle.group.visible;
      handle.group.visible = shouldShow;
      if (shouldShow) {
        positionOrnamentOnPot(handle.group, data.theta, data.y, this.stackOffsetFor(id));
        if (!wasVisible && !instant) {
          handle.popScale.current = 0.01;
          handle.popScale.target = 1.0;
        } else if (instant) {
          handle.popScale.current = 1.0;
          handle.popScale.target = 1.0;
        }
      }
    }
  }

  public startCareTool(taskId: CareTaskId): void {
    const leafTargets = this.lily.getLeafCareWorldTargets(4);
    const budTargets = this.lily.getBudCareWorldTargets();
    this.careTools.startTask(taskId, leafTargets, budTargets);

    if (taskId === 'water') {
      // Frame faucet (left), pot (center), and watering can (right) cleanly together
      this.camGoalPos = new THREE.Vector3(-0.08, 1.52, 4.95);
      this.camGoalTarget = new THREE.Vector3(-0.12, 0.86, 0.0);
    } else if (taskId === 'soil') {
      this.camGoalPos = new THREE.Vector3(0.35, 1.85, 2.55);
      this.camGoalTarget = new THREE.Vector3(0.05, 0.88, 0.0);
    } else if (taskId === 'leaf') {
      const stemH = this.lily.getCurrentStemHeight();
      this.camGoalPos = new THREE.Vector3(0.45, 0.95 + stemH * 0.55, 3.25);
      this.camGoalTarget = new THREE.Vector3(0.05, 0.88 + stemH * 0.48, 0.0);
    } else if (taskId === 'bud') {
      const ap = this.lily.getApexWorldPosition();
      if (this.currentDay >= 3) {
        this.camGoalPos = new THREE.Vector3(0.42, 2.08, 4.45);
        this.camGoalTarget = new THREE.Vector3(0.04, 1.74, 0.0);
      } else {
        this.camGoalPos = new THREE.Vector3(0.38, ap.y + 0.36, 2.55);
        this.camGoalTarget = new THREE.Vector3(0.04, ap.y, 0.0);
      }
    }
  }

  public cancelCareTool(): void {
    this.careTools.cancel(true);
    this.controls.enabled = true;
    this.resetCamera();
  }

  public playCareAnimation(taskId: CareTaskId): void {
    if (taskId === 'water') {
      this.careFx.triggerWater();
      this.soilWateredToday = true;
    } else if (taskId === 'soil') {
      this.careFx.triggerSoil();
    } else if (taskId === 'leaf') {
      this.careFx.triggerLeaf(this.lily.getCurrentStemHeight());
    } else if (taskId === 'bud') {
      this.careFx.triggerBud(this.lily.getApexWorldPosition());
    }
  }

  public startBloomFinale(): void {
    this.currentDay = 4;
    this.lily.setDayStage(4, false);
    this.lily.currentGrowth = Math.max(this.lily.currentGrowth, 0.98);
    this.lily.currentCrownScale = 1.0;
    this.lily.targetGrowth = 1.0;
    this.lily.targetCrownScale = 1.0;
    this.lily.targetBloom = 1.0;

    this.finaleTime = 0;
    this.finaleActive = true;
    this.lastReportedProgress = 0;
    this.camGoalPos = null;
    this.camGoalTarget = null;
    this.callbacks.onFinaleProgress(0, true);
  }

  public focusCameraOnPot(): void {
    this.camGoalPos = new THREE.Vector3(0.0, 0.78, 2.38);
    this.camGoalTarget = new THREE.Vector3(0.0, 0.56, 0.0);
  }

  public resetCamera(): void {
    const preset = DEFAULT_CAM_BY_DAY[this.currentDay];
    this.camGoalPos = preset.pos.clone();
    this.camGoalTarget = preset.target.clone();
  }

  private updateFinaleCamera(f: number): void {
    const apex = this.lily.getApexWorldPosition();
    if (f < 0.24) {
      const t = THREE.MathUtils.smoothstep(f, 0.0, 0.24);
      this._camPos.set(
        THREE.MathUtils.lerp(0.0, 0.95, t),
        THREE.MathUtils.lerp(2.2, apex.y + 0.45, t),
        THREE.MathUtils.lerp(4.95, 2.0, t),
      );
      this._camTarget.set(0, THREE.MathUtils.lerp(1.6, apex.y + 0.08, t), 0);
    } else if (f < 0.74) {
      const t = THREE.MathUtils.smoothstep(f, 0.24, 0.74);
      const angle = 0.45 + t * Math.PI * 1.18;
      const rad = THREE.MathUtils.lerp(2.2, 2.85, Math.sin(t * Math.PI));
      const height = apex.y + 0.56 + Math.sin(t * Math.PI) * 0.46;
      this._camPos.set(Math.sin(angle) * rad, height, Math.cos(angle) * rad);
      this._camTarget.set(0, apex.y + 0.04, 0);
    } else {
      const t = THREE.MathUtils.smoothstep(f, 0.74, 1.0);
      const endAngle = 0.45 + Math.PI * 1.18;
      const startX = Math.sin(endAngle) * 2.2;
      const startZ = Math.cos(endAngle) * 2.2;
      const hero = DEFAULT_CAM_BY_DAY[4];
      this._camPos.set(
        THREE.MathUtils.lerp(startX, hero.pos.x, t),
        THREE.MathUtils.lerp(apex.y + 0.56, hero.pos.y, t),
        THREE.MathUtils.lerp(startZ, hero.pos.z, t),
      );
      this._camTarget.lerpVectors(
        this._apexTmp.set(0, apex.y + 0.04, 0),
        hero.target,
        t,
      );
    }

    this.camera.position.lerp(this._camPos, 0.08);
    this.controls.target.lerp(this._camTarget, 0.08);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsed += dt;

    if (this.finaleActive) {
      this.finaleTime += dt;
      const progress = Math.min(1, this.finaleTime / GARDEN_CONFIG.FINALE_DURATION_SEC);
      if (Math.abs(progress - this.lastReportedProgress) > 0.015 || progress >= 1) {
        this.lastReportedProgress = progress;
        this.callbacks.onFinaleProgress(progress, progress < 1);
      }
      this.updateFinaleCamera(progress);
      if (this.finaleTime >= GARDEN_CONFIG.FINALE_DURATION_SEC) {
        this.finaleActive = false;
        this.finaleTime = -1;
        this.bloomPlayed = true;
        this.callbacks.onFinaleComplete();
      }
    } else if (this.camGoalPos && this.camGoalTarget) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, 4.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, 4.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, 4.2, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, 4.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, 4.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, 4.5, dt);
      if (this.camera.position.distanceTo(this.camGoalPos) < 0.025) {
        this.camGoalPos = null;
        this.camGoalTarget = null;
      }
    }

    const care = this.careFx.update(dt, this.lily.getApexWorldPosition());
    const toolFx = this.careTools.update(dt, this.elapsed, this.camera);

    const wetTarget = this.soilWateredToday
      ? 1.0
      : Math.max(0, Math.min(1, toolFx.soilWetnessBoost));
    this.currentWetness = THREE.MathUtils.damp(this.currentWetness, wetTarget, 2.6, dt);
    this.pot.soilMaterial.color.lerpColors(this._drySoilCol, this._wetSoilCol, this.currentWetness);
    this.pot.soilMaterial.roughness = THREE.MathUtils.lerp(0.95, 0.54, this.currentWetness - care.soilPulse * 0.12);
    this.pot.updateSoilStir(this.elapsed, Math.max(care.soilPulse, toolFx.soilStirImpulse));

    this.lily.update(dt, this.elapsed, {
      finaleTime: this.finaleActive ? this.finaleTime : -1,
      finaleDuration: GARDEN_CONFIG.FINALE_DURATION_SEC,
      leafBounce: care.leafBounce + toolFx.leafBounceImpulse * 0.75,
      budGlowBoost: Math.max(care.budGlow, toolFx.budGlowImpulse * 0.9),
      isDay4Idle: this.currentDay === 4 && !this.finaleActive,
    });

    const targetGlowLight = this.finaleActive
      ? 2.8 * Math.sin(Math.min(1, this.finaleTime / GARDEN_CONFIG.FINALE_DURATION_SEC) * Math.PI) + 0.85
      : this.currentDay === 4 && this.bloomPlayed
        ? 1.05
        : this.currentDay === 4
          ? 0.9
          : care.budGlow * 1.4;
    this.bloomFillLight.intensity = THREE.MathUtils.damp(
      this.bloomFillLight.intensity,
      targetGlowLight,
      3.5,
      dt,
    );
    const ap = this.lily.getApexWorldPosition();
    this.bloomFillLight.position.set(0, ap.y + 0.45, 0.65);

    // Animate & pop-scale every placed ornament on the pot
    for (const handle of this.ornaments.values()) {
      if (!handle.group.visible) continue;
      handle.update(this.elapsed);
      handle.popScale.current = THREE.MathUtils.damp(
        handle.popScale.current,
        handle.popScale.target,
        10,
        dt,
      );
      handle.group.scale.setScalar(handle.popScale.current);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown, true);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('resize', this.handleResize);

    this.controls.dispose();
    this.pot.dispose();
    this.lily.dispose();
    this.careFx.dispose();
    this.careTools.dispose();
    for (const handle of this.ornaments.values()) {
      handle.dispose();
    }
    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
