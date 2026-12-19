import { useEffect, useRef } from 'react';

interface EmberCanvasProps {
  reducedMotion: boolean;
  isPaused: boolean;
}

interface EmberParticle {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  glow: boolean;
}

export function EmberCanvas({ reducedMotion, isPaused }: EmberCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion || isPaused) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;

    const isMobile = window.innerWidth < 768;
    const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    const count = isMobile ? (lowCores ? 14 : 20) : lowCores ? 26 : 38;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncSize();
    window.addEventListener('resize', syncSize, { passive: true });

    const particles: EmberParticle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      radius: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 6,
      vy: -(6 + Math.random() * 11),
      alpha: 0.14 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      glow: idx % 4 === 0,
    }));

    let last = performance.now();
    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      for (const p of particles) {
        p.x += p.vx * dt + Math.sin(now * 0.00045 + p.phase) * 0.14;
        p.y += p.vy * dt;

        if (p.y < -12) {
          p.y = h + 12;
          p.x = Math.random() * w;
        }
        if (p.x < -12) p.x = w + 12;
        if (p.x > w + 12) p.x = -12;

        const flicker = 0.62 + 0.38 * Math.sin(now * 0.0016 + p.phase);
        const alpha = p.alpha * flicker;

        if (p.glow) {
          const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4.2);
          halo.addColorStop(0, `rgba(242, 202, 124, ${alpha})`);
          halo.addColorStop(0.45, `rgba(217, 138, 43, ${alpha * 0.42})`);
          halo.addColorStop(1, 'rgba(217, 138, 43, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 4.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(242, 202, 124, ${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
    };
  }, [reducedMotion, isPaused]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[4] h-full w-full"
    />
  );
}
