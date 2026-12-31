import { useEffect, useRef } from 'react';

interface StarfieldCanvasProps {
  density?: number;
  className?: string;
}

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
  phase: number;
  isGold: boolean;
}

export function StarfieldCanvas({ density = 75, className = '' }: StarfieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: density }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.7 + 0.45,
        speed: 0.08 + Math.random() * 0.22,
        alpha: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        isGold: Math.random() > 0.72,
      }));
    };

    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (const s of stars) {
        if (!prefersReduced) {
          s.y -= s.speed * (dt * 0.03);
          s.phase += dt * 0.0018;
          if (s.y < -4) {
            s.y = height + 4;
            s.x = Math.random() * width;
          }
        }
        const twinkle = prefersReduced ? 1 : 0.65 + 0.35 * Math.sin(s.phase);
        const a = Math.max(0.1, Math.min(1, s.alpha * twinkle));
        ctx.fillStyle = s.isGold
          ? `rgba(230, 195, 122, ${a})`
          : `rgba(200, 228, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none fixed inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    />
  );
}
