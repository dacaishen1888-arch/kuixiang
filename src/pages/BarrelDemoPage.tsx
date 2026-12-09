import { BambooBarrel } from '../components/BambooBarrel.tsx';

export function BarrelDemoPage() {
  return (
    <div className="barrel-demo">
      <p className="barrel-note">竹筒样稿。签条从筒口内扇开，尚未接入灵签。</p>
      <BambooBarrel />
    </div>
  );
}
