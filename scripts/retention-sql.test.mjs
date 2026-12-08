// src/domain/retention.ts 의 기간 값과 DB public.retention_days() 가 같은지 (한쪽을 바꾸면 다른 쪽도)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { RETENTION_DAYS } from '../src/domain/retention';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('retention_days', () => {
  it('마이그레이션의 숫자가 domain RETENTION_DAYS 와 같음', () => {
    const sql = readFileSync(
      join(root, 'supabase/migrations/20261221000000_retention.sql'),
      'utf8',
    );
    for (const [kind, days] of Object.entries(RETENTION_DAYS)) {
      expect(sql).toMatch(new RegExp(`when '${kind}' then ${days}\\b`));
    }
  });
});
