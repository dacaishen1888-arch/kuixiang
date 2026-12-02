import type { SPREADS } from './tarot.ts';

export type SpreadId = (typeof SPREADS)[number]['id'];

export type SlotPoint = { x: number; y: number; turn?: boolean };

export type SpreadLayout = {
  id: SpreadId;
  cardW: number;
  cardH: number;
  faceW: number;
  faceH: number;
  w: number;
  h: number;
  slots: SlotPoint[];
};

function pack(id: SpreadId, cardW: number, cardH: number, faceW: number, faceH: number, slots: SlotPoint[]): SpreadLayout {
  const w = Math.max(...slots.map((slot) => slot.x + cardW));
  const h = Math.max(...slots.map((slot) => slot.y + cardH));
  return { id, cardW, cardH, faceW, faceH, w, h, slots };
}

/** 牌位原点。缩略图和牌位区都读这一份，y 向下增大。 */
export const TAROT_LAYOUT: Record<SpreadId, SpreadLayout> = {
  one: pack('one', 84, 128, 52, 78, [{ x: 0, y: 0 }]),
  three: pack('three', 84, 128, 52, 78, [
    { x: 0, y: 0 },
    { x: 96, y: 0 },
    { x: 192, y: 0 },
  ]),
  // 上、下、左、右、中
  five: pack('five', 68, 98, 40, 62, [
    { x: 80, y: 0 },
    { x: 80, y: 220 },
    { x: 0, y: 110 },
    { x: 160, y: 110 },
    { x: 80, y: 110 },
  ]),
  // 对称新月：顶端、两侧错落、正下一点
  moon: pack('moon', 68, 98, 40, 62, [
    { x: 0, y: 220 },
    { x: 80, y: 110 },
    { x: 160, y: 0 },
    { x: 240, y: 110 },
    { x: 320, y: 220 },
    { x: 160, y: 110 },
  ]),
  // U 形开口朝上：1 左上，4 最底，7 右上
  horse: pack('horse', 68, 98, 40, 62, [
    { x: 0, y: 0 },
    { x: 80, y: 110 },
    { x: 160, y: 220 },
    { x: 240, y: 330 },
    { x: 320, y: 220 },
    { x: 400, y: 110 },
    { x: 480, y: 0 },
  ]),
  // 1 中，2 横压，3 下，4 左，5 上，6 右；7–10 右侧竖列自下而上，间距 60
  cross: pack('cross', 68, 98, 40, 62, [
    { x: 80, y: 165 },
    { x: 80, y: 165, turn: true },
    { x: 80, y: 275 },
    { x: 0, y: 165 },
    { x: 80, y: 55 },
    { x: 160, y: 165 },
    { x: 288, y: 330 },
    { x: 288, y: 220 },
    { x: 288, y: 110 },
    { x: 288, y: 0 },
  ]),
};
