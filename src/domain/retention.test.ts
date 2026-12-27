import { describe, expect, it } from 'vitest';

import {
  DEVICE_SYNC_HORIZON_DAYS,
  expiredLocalTombstones,
  goneUpdateAction,
  isServerPurgeable,
  needsFullResync,
  reviewsOfRecords,
  rowsMissingOnServer,
  SOFT_DELETE_RETENTION_DAYS,
} from './retention';

const NOW = new Date('2026-12-09T00:00:00.000Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

describe('기간 값', () => {
  it('기기 기준은 서버 영구 삭제보다 앞섬', () => {
    expect(DEVICE_SYNC_HORIZON_DAYS).toBeLessThan(SOFT_DELETE_RETENTION_DAYS);
    expect(DEVICE_SYNC_HORIZON_DAYS).toBe(60);
  });
});

describe('isServerPurgeable', () => {
  it('묘비이고 서버가 받은 지 90일 지났을 때만', () => {
    expect(
      isServerPurgeable({ deleted_at: daysAgo(200), server_updated_at: daysAgo(91) }, NOW),
    ).toBe(true);
    expect(
      isServerPurgeable({ deleted_at: daysAgo(200), server_updated_at: daysAgo(89) }, NOW),
    ).toBe(false);
    expect(isServerPurgeable({ deleted_at: null, server_updated_at: daysAgo(500) }, NOW)).toBe(
      false,
    );
  });

  it('deleted_at(기기 시계)이 아주 옛날이어도 서버 시각 기준', () => {
    expect(
      isServerPurgeable({ deleted_at: '2000-01-01T00:00:00Z', server_updated_at: daysAgo(1) }, NOW),
    ).toBe(false);
  });
});

describe('needsFullResync', () => {
  it('처음 받기는 원래 전부라 아님', () => {
    expect(needsFullResync(null, null, NOW)).toBe(false);
  });

  it('받은 시각을 모르면(이전 버전) 한 번 전체', () => {
    expect(needsFullResync(daysAgo(1), null, NOW)).toBe(true);
  });

  it('60일 넘게 받지 못했으면 전체', () => {
    expect(needsFullResync(daysAgo(100), daysAgo(59), NOW)).toBe(false);
    expect(needsFullResync(daysAgo(100), daysAgo(61), NOW)).toBe(true);
  });
});

describe('rowsMissingOnServer', () => {
  it('서버에 없고 큐에도 없는 행만', () => {
    expect(rowsMissingOnServer(['a', 'b', 'c'], new Set(['a']), new Set(['c']))).toEqual(['b']);
  });
});

describe('expiredLocalTombstones', () => {
  it('서버 시각 기준 60일 지난 묘비만', () => {
    const rows = [
      { id: 'old', deleted_at: daysAgo(70), server_updated_at: daysAgo(61) },
      { id: 'recent', deleted_at: daysAgo(70), server_updated_at: daysAgo(59) },
      { id: 'alive', deleted_at: null, server_updated_at: daysAgo(400) },
      { id: 'unsent', deleted_at: daysAgo(70), server_updated_at: null },
    ];
    expect(expiredLocalTombstones(rows, NOW)).toEqual(['old']);
  });

  it('지운 회차의 리뷰도 함께', () => {
    const reviews = [
      { id: 'rv1', record_id: 'r1' },
      { id: 'rv2', record_id: 'r2' },
    ];
    expect(reviewsOfRecords(reviews, new Set(['r1']))).toEqual(['rv1']);
  });
});

describe('goneUpdateAction', () => {
  it('목표 · 찜 되살리기만 새 id 로 다시 만듦', () => {
    expect(goneUpdateAction('favorites', { deleted_at: null }, { deleted_at: null })).toBe(
      'reinsert',
    );
    expect(goneUpdateAction('goals', { target: 5, deleted_at: null }, { deleted_at: null })).toBe(
      'reinsert',
    );
  });

  it('그 밖에는 지워진 쪽을 따름', () => {
    expect(goneUpdateAction('goals', { target: 5 }, { deleted_at: null })).toBe('drop');
    expect(goneUpdateAction('favorites', { deleted_at: daysAgo(1) }, null)).toBe('drop');
    expect(goneUpdateAction('goals', { deleted_at: null }, null)).toBe('drop');
    expect(goneUpdateAction('records', { deleted_at: null }, { deleted_at: null })).toBe('drop');
    expect(goneUpdateAction('goals', { deleted_at: null }, { deleted_at: daysAgo(1) })).toBe(
      'drop',
    );
  });
});
