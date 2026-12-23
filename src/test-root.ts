import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 测试从仓库根目录启动预览服务，不依赖某台机器上的绝对路径。 */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST_INDEX = path.join(ROOT, 'dist/index.html');
