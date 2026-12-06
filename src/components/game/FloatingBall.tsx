import React, { useEffect, useRef } from 'react';

// Three glowing balls bouncing around behind the UI on every menu screen.
// Capped at 30fps and pointer-events disabled, so it never affects taps.
const FloatingBall: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const balls = [
      { x: w * 0.25, y: h * 0.35, r: 9, dx: 1.2, dy: 0.9, hue: 190 },
      { x: w * 0.72, y: h * 0.55, r: 6, dx: -0.9, dy: 1.3, hue: 320 },
      { x: w * 0.5, y: h * 0.18, r: 5, dx: 0.7, dy: -1.1, hue: 50 },
    ];

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 33) return; // 30fps cap
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const b of balls) {
        b.x += b.dx;
        b.y += b.dy;
        if (b.x < b.r || b.x > w - b.r) b.dx *= -1;
        if (b.y < b.r || b.y > h - b.r) b.dy *= -1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${b.hue}, 100%, 68%, 0.9)`;
        ctx.shadowColor = `hsla(${b.hue}, 100%, 60%, 1)`;
        ctx.shadowBlur = 18;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
};

export default FloatingBall;
