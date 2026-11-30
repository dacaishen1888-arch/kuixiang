export type ReadingBlock = {
  id: string;
  title: string;
  body: string[];
};

export type Reading = {
  blocks: ReadingBlock[];
};

export const READING_NOTE = '仅供文化参考';

export function readingText(reading: Reading): string {
  const body = reading.blocks.map((block) => `${block.title}\n${block.body.join('\n')}`).join('\n\n');
  return `${body}\n${READING_NOTE}`;
}

export function block(id: string, title: string, body: string[]): ReadingBlock {
  return { id, title, body: body.filter((line) => line.trim().length > 0) };
}
