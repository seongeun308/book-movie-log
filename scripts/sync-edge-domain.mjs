// src/domain 의 순수 파일을 Edge Function 이 쓸 수 있게 supabase/functions/_shared/domain 으로 복사.
// 원본은 src/domain — 복사본은 고치지 말 것. `npm test` 가 둘이 같은지 확인함 (src/domain/edgeSync.test.ts).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EDGE_DOMAIN_FILES = [
  'edition.ts',
  'genreMap.ts',
  'palette.ts',
  'bookSize.ts',
  'search.ts',
  'ocr.ts',
  'ocrQuota.ts',
  'workInfo.ts',
  'person.ts',
  'author.ts',
  'movieMatch.ts',
  'workExtras.ts',
  'cacheRefresh.ts',
];
export const HEADER =
  '// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)\n';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const srcDir = join(root, 'src/domain');
export const outDir = join(root, 'supabase/functions/_shared/domain');

/** 같은 폴더 파일 import 는 Deno 가 읽게 확장자를 붙임 (`from './search'` → `from './search.ts'`) */
export function expected(file) {
  const src = readFileSync(join(srcDir, file), 'utf8');
  return HEADER + src.replace(/(from '\.\/[\w.-]+?)(?<!\.ts)'/g, "$1.ts'");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const f of EDGE_DOMAIN_FILES) writeFileSync(join(outDir, f), expected(f));
  console.log(`synced ${EDGE_DOMAIN_FILES.length} files → supabase/functions/_shared/domain`);
}
