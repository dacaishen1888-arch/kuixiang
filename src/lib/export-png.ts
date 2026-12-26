import { toPng } from 'html-to-image';

export async function exportNode(node: HTMLElement, filename: string): Promise<void> {
  try {
    const dataUrl = await toPng(node, {
      backgroundColor: '#12100e',
      pixelRatio: 2,
      cacheBust: true,
    });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    link.click();
  } catch (err) {
    window.alert(err instanceof Error ? `导出失败：${err.message}` : '导出失败');
  }
}
