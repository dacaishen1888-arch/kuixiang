import { useEffect, useRef } from 'react';

export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const dots = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 97) % 1000 / 1000,
      y: 0.18 + ((i * 53) % 220) / 1000,
      r: 1 + (i % 3) * 0.6,
      s: 0.15 + (i % 5) * 0.05,
    }));
    function draw(time: number) {
      const node = ref.current;
      const pen = node?.getContext('2d');
      if (!node || !pen) return;
      const width = node.clientWidth;
      const height = node.clientHeight;
      if (node.width !== width || node.height !== height) {
        node.width = width;
        node.height = height;
      }
      pen.clearRect(0, 0, width, height);
      for (const dot of dots) {
        const drift = reduce ? 0 : (time / 8000) * dot.s;
        const x = ((dot.x + drift) % 1) * width;
        const y = dot.y * height;
        pen.beginPath();
        pen.fillStyle = 'rgba(227, 201, 141, 0.55)';
        pen.arc(x, y, dot.r, 0, Math.PI * 2);
        pen.fill();
      }
      if (!reduce) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
