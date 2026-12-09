type BarrelProps = { shaking?: boolean; drawn?: boolean };

/** Approved photo, split into back / sticks / one rising stick / front. */
export function BambooBarrel({ shaking = false, drawn = false }: BarrelProps) {
  return (
    <div className={`barrel-stack${shaking ? ' is-shake' : ''}${drawn ? ' is-drawn' : ''}`} role="img" aria-label="竹签筒">
      <img src="/barrel/back.png" alt="" />
      <img className="barrel-sticks" src="/barrel/sticks.png" alt="" />
      <img className="barrel-one" src="/barrel/stick.png" alt="" />
      <img src="/barrel/front.png" alt="" />
    </div>
  );
}
