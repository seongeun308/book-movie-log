// 웹 글자 인식 실행기(onnxruntime-web)를 public/ocr/ort 로 복사 — 브라우저가 처음 쓸 때만 받아 감.
// Metro 번들에 넣지 않으려고 정적 파일로 둠 (repositories/ocr.web.ts). 복사본은 .gitignore.
// npm install 뒤(postinstall)에 자동으로 돎.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules/onnxruntime-web/dist');
const to = join(root, 'public/ocr/ort');
const FILES = ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];

if (!existsSync(from)) {
  console.warn('copy-ort: onnxruntime-web 이 없어 건너뜀');
  process.exit(0);
}
mkdirSync(to, { recursive: true });
for (const f of FILES) copyFileSync(join(from, f), join(to, f));
console.log(`copy-ort: ${FILES.length}개 → public/ocr/ort`);
