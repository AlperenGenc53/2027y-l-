import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { X } from 'lucide-react';
import { GARDEN_CONFIG, type OrnamentId } from '../config/gardenConfig';
import { createOrnamentMesh } from '../three/ornaments';

interface RewardModalProps {
  day: 1 | 2 | 3;
  ornamentIds: OrnamentId[];
  onCloseAndPlace: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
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

function Ornament3DPreview({ id }: { id: OrnamentId }) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoft = detectSoftwareGl();
    const w = container.clientWidth || 240;
    const h = container.clientHeight || 220;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 5);
    camera.position.set(0, 0.015, 0.42);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !isSoft });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xffeef6, 0x3b2d35, 1.05));
    const key = new THREE.DirectionalLight(0xfff5ec, 2.5);
    key.position.set(1.5, 2.0, 2.0);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb8db, 1.45);
    rim.position.set(-1.5, 1.2, -1.5);
    scene.add(rim);

    const handle = createOrnamentMesh(id);
    handle.group.position.set(0, 0, 0);
    handle.group.scale.setScalar(1.22);
    scene.add(handle.group);

    let disposed = false;
    let rafId = 0;
    const start = performance.now();

    const draw = () => {
      if (disposed) return;
      const t = (performance.now() - start) / 1000;
      handle.update(t);
      handle.group.rotation.y = Math.sin(t * 0.9) * 0.55;
      handle.group.rotation.x = Math.sin(t * 0.65) * 0.14;
      handle.group.position.y = Math.sin(t * 1.4) * 0.008;
      renderer.render(scene, camera);

      if (isSoft) {
        rafId = window.setTimeout(draw, 95);
      } else {
        rafId = requestAnimationFrame(draw);
      }
    };
    draw();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      handle.dispose();
      env.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [id]);

  return <div ref={mountRef} className="w-[240px] h-[210px] mx-auto" />;
}

export function RewardModal({ day, ornamentIds, onCloseAndPlace }: RewardModalProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeId = ornamentIds[selectedIndex] || ornamentIds[0];
  const activeMeta = GARDEN_CONFIG.ORNAMENTS.find((o) => o.id === activeId);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090a0e]/78 p-4">
      <div className="relative w-full max-w-sm bg-[#161923] border border-[#f2c4da]/22 rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.65)] px-6 py-6 text-center">
        <button
          type="button"
          onClick={onCloseAndPlace}
          title="Kapat"
          className="absolute top-4 right-4 p-1.5 text-[#9c95a3] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-xs text-[#e8b4cd] tracking-[0.04em] font-medium">
          {day}. Gün Tamamlandı
        </p>
        <h2 className="font-display text-3xl text-[#fbf4f8] mt-1 font-medium">
          {ornamentIds.length === 1
            ? 'Yeni Süsleme Kazandın'
            : `${ornamentIds.length} Yeni Süsleme Kazandın`}
        </h2>

        {/* Live rotating real 3D showcase */}
        <div className="my-3 relative flex items-center justify-center">
          <div className="absolute w-44 h-44 rounded-full bg-[radial-gradient(circle,rgba(244,155,195,0.22)_0%,rgba(244,155,195,0.0)_72%)] pointer-events-none" />
          <Ornament3DPreview id={activeId} />
        </div>

        <p className="text-base font-medium text-[#f5e7ef]">
          {activeMeta?.name}
        </p>
        <p className="text-xs text-[#a59eae] mt-1 leading-relaxed">
          Süslemeyi saksının ön, yan veya arka yüzeyine istediğin yere sürükleyerek yerleştirebilirsin.
        </p>

        {/* Selector tabs when multiple rewards were earned on Day 2 or Day 3 */}
        {ornamentIds.length > 1 && (
          <div className="mt-4 flex items-center justify-center gap-1.5">
            {ornamentIds.map((oid, idx) => {
              const meta = GARDEN_CONFIG.ORNAMENTS.find((o) => o.id === oid);
              return (
                <button
                  key={oid}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    idx === selectedIndex
                      ? 'bg-[#312433] text-[#f9d8e8] border border-[#f2b8d4]/35'
                      : 'bg-[#1f232e] text-[#a59eae] border border-white/8 hover:text-white'
                  }`}
                >
                  {meta?.name}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onCloseAndPlace}
          className="mt-5 w-full py-2.5 px-4 text-sm font-semibold bg-[#f4b9d5] text-[#171118] rounded-xl hover:bg-[#f9cde2] transition-colors cursor-pointer"
        >
          Saksıya Yerleştir
        </button>
      </div>
    </div>
  );
}
