import { Mark } from './Icon.tsx';

export function NavGlyph({ id, size = 28 }: { id: string; size?: number }) {
  return <Mark id={id} size={size} />;
}
