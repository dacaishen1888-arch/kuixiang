import { useEffect, useRef } from 'react';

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
      depth: i % 3 === 0 ? 0.012 : 0.04,
    }));
    type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number; width: number };
    let frame = 0;
    let px = 0;
    let py = 0;
    let nextSpawn = 600;
    let meteors: Meteor[] = [];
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
      gx.addColorStop(0, 'rgba(122, 63, 176, 0)');
      gx.addColorStop(0.45, 'rgba(180, 35, 90, 0.07)');
      gx.addColorStop(0.7, 'rgba(122, 63, 176, 0)');
      pen.fillStyle = gx;
      pen.fillRect(0, 0, width, height);
      for (const star of stars) {
        const tw = reduce || narrow ? 0.7 : 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time / 900 + star.p * 8));
        const x = (star.x + px * star.depth * shift) * width;
        const y = (star.y + py * star.depth * 0.62 * shift) * height;
        pen.beginPath();
        pen.fillStyle = `rgba(244, 220, 230, ${tw})`;
        pen.arc(x, y, star.r, 0, Math.PI * 2);
        pen.fill();
      }
      if (!reduce && time > nextSpawn && meteors.length < (narrow ? 2 : 4)) {
        const burst = narrow ? 1 : 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < burst; i++) {
          const speed = (narrow ? 3.2 : 4.5) + Math.random() * (narrow ? 3 : 6);
          meteors.push({
            x: width * (0.45 + Math.random() * 0.6),
            y: height * Math.random() * 0.4,
            vx: -speed * (0.8 + Math.random() * 0.35),
            vy: speed * (0.4 + Math.random() * 0.4),
            life: 0,
            max: 36 + Math.random() * 48,
            width: 0.8 + Math.random() * 1.3,
          });
        }
        nextSpawn = time + (narrow ? 3200 : 1000) + Math.random() * (narrow ? 4200 : 3000);
      }
      meteors = meteors.filter((item) => item.life < item.max && item.x > -80 && item.y < height + 80);
      for (const item of meteors) {
        item.life += 1;
        item.x += item.vx;
        item.y += item.vy;
        const t = item.life / item.max;
        const alpha = (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * (0.35 + (item.width - 0.8) * 0.25);
        const tail = 16 + (1 - t) * (narrow ? 28 : 52);
        pen.strokeStyle = `rgba(246, 231, 193, ${Math.max(0, alpha)})`;
        pen.lineWidth = item.width;
        pen.beginPath();
        pen.moveTo(item.x, item.y);
        pen.lineTo(item.x - item.vx * (tail / 10), item.y - item.vy * (tail / 10));
        pen.stroke();
      }
      if (!narrow) {
        pen.fillStyle = 'rgba(214, 206, 186, 0.35)';
        for (const house of MANSIONS) {
          pen.beginPath();
          pen.arc(house.x * width, house.y * height * 0.9, 1.1, 0, Math.PI * 2);
          pen.fill();
        }
      }
      if (!reduce) frame = requestAnimationFrame(draw);
    }
    draw(0);
    if (!reduce) frame = requestAnimationFrame(draw);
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
