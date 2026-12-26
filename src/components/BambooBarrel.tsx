type BarrelProps = { shaking?: boolean; drawn?: boolean };

/** Designer layered assets (1728x2304, aligned): back / sticks / front. */
export function BambooBarrel({ shaking = false, drawn = false }: BarrelProps) {
  return (
    <div className={`barrel-stack${shaking ? ' is-shake' : ''}${drawn ? ' is-drawn' : ''}`} role="img" aria-label="竹签筒">
      <img className="barrel-back" src="/barrel/back.png" alt="" />
      <img className="barrel-sticks" src="/barrel/sticks.png" alt="" />
      <img className="barrel-front" src="/barrel/front.png" alt="" />
    </div>
  );
}
