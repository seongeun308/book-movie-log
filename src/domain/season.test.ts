import { describe, expect, it } from 'vitest';

import { isSnowSeason } from './season';

describe('isSnowSeason', () => {
  it('12월 15일부터 31일까지, 해와 상관없이', () => {
    expect(isSnowSeason('2026-12-15')).toBe(true);
    expect(isSnowSeason('2027-12-25')).toBe(true);
    expect(isSnowSeason('2026-12-31')).toBe(true);
  });
  it('그 밖에는 내리지 않음', () => {
    expect(isSnowSeason('2026-12-14')).toBe(false);
    expect(isSnowSeason('2027-01-01')).toBe(false);
    expect(isSnowSeason('2026-07-20')).toBe(false);
  });
});
