import { useState } from 'react';
import { copyText } from '../lib/clipboard.ts';

export function ResultActions({ text, onExport }: { text: string; onExport: () => void }) {
  const [done, setDone] = useState(false);
  return (
    <div className="actions no-print">
      <button
        className="btn ghost"
        onClick={() => {
          void copyText(text).then(() => {
            setDone(true);
            window.setTimeout(() => setDone(false), 1200);
          });
        }}
      >
        {done ? '已复制' : '复制'}
      </button>
      <button className="btn ghost" onClick={() => window.print()}>打印</button>
      <button className="btn line" onClick={onExport}>导出图片</button>
    </div>
  );
}
