import { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
}

interface SnowfallOverlayProps {
  enabled?: boolean;
}

export function SnowfallOverlay({ enabled = true }: SnowfallOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    // Fine, crisp snow specks inspired by subtle dark/frost winter UI
    const flakeCount = width < 768 ? 38 : 68;
    const flakes: Flake[] = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.75 + Math.random() * 1.45,
      vy: 0.35 + Math.random() * 0.75,
      vx: (Math.random() - 0.5) * 0.18,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.007 + Math.random() * 0.014,
      alpha: theme === 'dark' ? 0.22 + Math.random() * 0.55 : 0.2 + Math.random() * 0.32,
    }));

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        if (animate) {
          f.swayPhase += f.swaySpeed;
          f.y += f.vy;
          f.x += f.vx + Math.sin(f.swayPhase) * 0.22;

          if (f.y > height + 6) {
            f.y = -6;
            f.x = Math.random() * width;
          }
          if (f.x > width + 6) f.x = -6;
          if (f.x < -6) f.x = width + 6;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle =
          theme === 'dark'
            ? `rgba(240, 246, 252, ${f.alpha})`
            : `rgba(98, 139, 173, ${f.alpha})`;
        ctx.fill();
      }
    };

    if (reducedMotion) {
      drawFrame(false);
      window.addEventListener('resize', resize);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    const tick = () => {
      drawFrame(true);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [theme, enabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="snowfall-overlay"
      className="pointer-events-none fixed inset-0 z-40 select-none"
    />
  );
}
