import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { EDGE_DOMAIN_FILES, expected, outDir } from './sync-edge-domain.mjs';

describe('Edge Function 용 도메인 복사본', () => {
  it.each(EDGE_DOMAIN_FILES)('%s 가 src/domain 과 같음 (다르면 npm run sync:edge)', (f) => {
    const path = join(outDir, f);
    expect(existsSync(path)).toBe(true);
    expect(readFileSync(path, 'utf8')).toBe(expected(f));
  });
});
