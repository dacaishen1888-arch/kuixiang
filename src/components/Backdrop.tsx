import { useEffect, useRef } from 'react';

const DIPPER: { name: string; x: number; y: number }[] = [
  { name: '天枢', x: 0.36, y: 0.22 },
  { name: '天璇', x: 0.43, y: 0.30 },
  { name: '天玑', x: 0.51, y: 0.26 },
  { name: '天权', x: 0.56, y: 0.18 },
  { name: '玉衡', x: 0.64, y: 0.15 },
  { name: '开阳', x: 0.72, y: 0.11 },
  { name: '摇光', x: 0.80, y: 0.06 },
];
const DIPPER_LINKS = [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]];

const MANSIONS = Array.from({ length: 28 }, (_, i) => ({
  x: 0.08 + (i / 27) * 0.84,
  y: 0.62 + Math.sin(i * 0.7) * 0.06,
}));

export function Backdrop({ prominent = false }: { prominent?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const narrow = window.matchMedia('(max-width: 768px)').matches;
    const count = narrow ? 28 : 240;
    const stars = Array.from({ length: count }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 57) % 1000) / 1000,
      r: 0.4 + (i % 5) * 0.28,
      p: (i % 9) / 9,
    }));
    let frame = 0;
    let px = 0;
    let py = 0;
    function onMove(event: PointerEvent) {
      px = event.clientX / window.innerWidth - 0.5;
      py = event.clientY / window.innerHeight - 0.5;
    }
    if (!reduce && !narrow) window.addEventListener('pointermove', onMove);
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
      const shift = reduce || narrow ? 0 : 1;
      const gx = pen.createLinearGradient(0, height * 0.2, width, height * 0.8);
      gx.addColorStop(0, 'rgba(180, 190, 210, 0)');
      gx.addColorStop(0.45, 'rgba(190, 198, 214, 0.05)');
      gx.addColorStop(0.7, 'rgba(180, 190, 210, 0)');
      pen.fillStyle = gx;
      pen.fillRect(0, 0, width, height);
      for (const star of stars) {
        const tw = reduce || narrow ? 0.7 : 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time / 900 + star.p * 8));
        const x = (star.x + px * 0.015 * shift) * width;
        const y = (star.y + py * 0.01 * shift) * height;
        pen.beginPath();
        pen.fillStyle = `rgba(236, 230, 214, ${tw})`;
        pen.arc(x, y, star.r, 0, Math.PI * 2);
        pen.fill();
      }
      const pts = DIPPER.map((star) => ({
        name: star.name,
        x: width * (narrow ? 0.62 : 0.74) + (star.x - 0.36) * width * (narrow ? 0.22 : prominent ? 0.24 : 0.18) + px * 4 * shift,
        y: (narrow ? 8 : 86) + star.y * (narrow ? 28 : prominent ? 110 : 80) + py * 3 * shift,
      }));
      pen.save();
      pen.globalAlpha = prominent ? 0.34 : 0.22;
      pen.strokeStyle = 'rgba(227, 201, 141, 0.9)';
      pen.lineWidth = 1;
      pen.beginPath();
      for (const [a, b] of DIPPER_LINKS) {
        const from = pts[a];
        const to = pts[b];
        if (!from || !to) continue;
        pen.moveTo(from.x, from.y);
        pen.lineTo(to.x, to.y);
      }
      pen.stroke();
      for (const star of pts) {
        pen.beginPath();
        pen.fillStyle = '#f6e7c1';
        pen.arc(star.x, star.y, narrow ? 1.4 : 1.8, 0, Math.PI * 2);
        pen.fill();
      }
      pen.restore();
      if (!narrow) {
        pen.fillStyle = 'rgba(214, 206, 186, 0.35)';
        for (const house of MANSIONS) {
          pen.beginPath();
          pen.arc(house.x * width, house.y * height * 0.9, 1.1, 0, Math.PI * 2);
          pen.fill();
        }
      }
      if (!reduce && !narrow) frame = requestAnimationFrame(draw);
    }
    draw(0);
    if (!reduce && !narrow) frame = requestAnimationFrame(draw);
    const onResize = () => draw(0);
    if (narrow || reduce) window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
    };
  }, [prominent]);
  return <canvas ref={ref} className="starfield" aria-hidden="true" />;
}
