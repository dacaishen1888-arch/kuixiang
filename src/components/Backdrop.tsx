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
      const scale = narrow ? 0.42 : prominent ? 1 : 0.72;
      const ox = narrow ? 12 : prominent ? width * 0.08 : width * 0.18;
      const oy = narrow ? 8 : prominent ? height * 0.04 : height * 0.02;
      const pts = DIPPER.map((star) => ({
        name: star.name,
        x: narrow ? width * 0.22 + star.x * 140 : ox + star.x * width * scale + px * 8 * shift,
        y: narrow ? 6 + star.y * 36 : oy + star.y * height * 0.55 * (prominent ? 1.15 : 0.8) + py * 6 * shift,
      }));
      pen.strokeStyle = 'rgba(227, 201, 141, 0.78)';
      pen.lineWidth = prominent ? 1.4 : 1;
      pen.beginPath();
      for (const [a, b] of DIPPER_LINKS) {
        const from = pts[a];
        const to = pts[b];
        if (!from || !to) continue;
        pen.moveTo(from.x, from.y);
        pen.lineTo(to.x, to.y);
      }
      pen.stroke();
      pen.font = `${prominent ? 13 : 11}px "KX Sans", sans-serif`;
      pen.fillStyle = 'rgba(243, 231, 206, 0.88)';
      for (const star of pts) {
        pen.beginPath();
        pen.fillStyle = '#f6e7c1';
        pen.arc(star.x, star.y, narrow ? 1.6 : prominent ? 2.4 : 1.8, 0, Math.PI * 2);
        pen.fill();
        if (narrow) continue;
        pen.fillStyle = 'rgba(243, 231, 206, 0.9)';
        pen.fillText(star.name, star.x + 6, star.y - 6);
      }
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
