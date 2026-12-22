import { describe, expect, it } from 'vitest';

import {
  isMissingTable,
  tableSince,
  advanceCursor,
  applyLocalPatch,
  calendarRows,
  canDiscardLocal,
  classifyPushError,
  localDbName,
  offlineBannerText,
  pullSince,
  pushPayload,
  reconnectToastText,
  retryDelayMs,
  shouldApplyPulled,
  signOutConfirm,
  summarizeWorks,
  type RecordRow,
  type WorkRow,
} from './sync';

const rec = (over: Partial<RecordRow>): RecordRow => ({
  id: 'r1',
  work_id: 'w1',
  edition_id: null,
  round: 1,
  status: 'done',
  planned_date: null,
  started_date: null,
  finished_date: '2026-03-10',
  rating: null,
  created_at: '2026-03-01T00:00:00.000Z',
  updated_at: '2026-03-01T00:00:00.000Z',
  deleted_at: null,
  ...over,
});

describe('classifyPushError', () => {
  it('응답이 없으면 오프라인', () => {
    expect(classifyPushError({ message: 'TypeError: Network request failed' })).toBe('offline');
    expect(classifyPushError({ message: 'Failed to fetch', status: 0 })).toBe('offline');
  });
  it('서버 일시 오류 · 토큰 만료는 다시 시도', () => {
    expect(classifyPushError({ code: '', message: 'x', status: 503 })).toBe('retry');
    expect(classifyPushError({ code: 'PGRST301', message: 'JWT expired', status: 401 })).toBe(
      'retry',
    );
  });
  it('unique 위반은 제약별로 나눔', () => {
    const dup = (c: string) =>
      classifyPushError({
        code: '23505',
        message: `duplicate key value violates unique constraint "${c}"`,
        status: 409,
      });
    expect(dup('records_pkey')).toBe('already_exists');
    expect(dup('records_user_id_work_id_round_key')).toBe('round_conflict');
    expect(dup('goals_user_id_year_type_key')).toBe('goal_conflict');
    expect(dup('goals_user_id_year_type_month_key')).toBe('goal_conflict');
    expect(dup('favorites_user_id_work_id_key')).toBe('favorite_conflict');
    expect(dup('user_cover_overrides_work_uq')).toBe('rejected');
  });
  it('규칙 위반은 거절', () => {
    expect(
      classifyPushError({
        code: '23514',
        message: '리뷰는 완료한 회차에만 쓸 수 있어요',
        status: 400,
      }),
    ).toBe('rejected');
    expect(classifyPushError({ code: '23503', message: 'record not found', status: 409 })).toBe(
      'rejected',
    );
  });
});

describe('retryDelayMs', () => {
  it('2초부터 두 배, 최대 1분', () => {
    expect(retryDelayMs(0)).toBe(2_000);
    expect(retryDelayMs(1)).toBe(4_000);
    expect(retryDelayMs(10)).toBe(60_000);
  });
});

describe('받기 커서', () => {
  it('처음이면 전부', () => {
    expect(pullSince(null)).toBeNull();
  });
  it('커서에서 2분 겹쳐 받음', () => {
    expect(pullSince('2026-03-01T00:10:00.000Z')).toBe('2026-03-01T00:08:00.000Z');
  });
  it('커서는 받은 것 중 가장 늦은 서버 시각으로, 뒤로 가지 않음', () => {
    expect(
      advanceCursor('2026-03-01T00:00:00.000Z', [
        '2026-03-01T00:05:00+00:00',
        null,
        '2026-02-01T00:00:00Z',
      ]),
    ).toBe('2026-03-01T00:05:00.000Z');
    expect(advanceCursor('2026-03-01T00:00:00.000Z', ['2026-02-01T00:00:00Z'])).toBe(
      '2026-03-01T00:00:00.000Z',
    );
    expect(advanceCursor(null, [])).toBeNull();
  });
  it('올리지 못한 변경이 있는 행은 받아 온 값으로 덮지 않음', () => {
    expect(shouldApplyPulled(true)).toBe(false);
    expect(shouldApplyPulled(false)).toBe(true);
  });
});

describe('나중에 더해진 테이블 (favorites)', () => {
  it('서버에 테이블이 없다는 오류만 가림', () => {
    expect(isMissingTable({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTable({ code: '42P01' })).toBe(true);
    expect(isMissingTable({ code: '42501' })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });

  it('처음 받을 때는 커서와 상관없이 전부, 그 뒤로는 증분', () => {
    const since = '2026-12-20T00:00:00.000Z';
    expect(tableSince('favorites', since, false)).toBeNull();
    expect(tableSince('favorites', since, true)).toBe(since);
    expect(tableSince('records', since, false)).toBe(since);
  });
});

describe('로컬 쓰기 · 올릴 값', () => {
  it('기존 값에 바뀐 필드와 수정 시각을 덮음', () => {
    expect(
      applyLocalPatch(
        { id: 'r1', rating: 3, status: 'done' },
        { rating: 4.5 },
        '2026-03-02T00:00:00.000Z',
      ),
    ).toEqual({ id: 'r1', rating: 4.5, status: 'done', updated_at: '2026-03-02T00:00:00.000Z' });
  });
  it('바뀐 필드만 + 수정 시각, 서버가 정하는 컬럼은 뺌', () => {
    expect(
      pushPayload({
        patch: { id: 'r1', rating: 4, user_id: 'u', hidden: true, server_updated_at: 'x' },
        updatedAt: '2026-03-02T00:00:00.000Z',
      }),
    ).toEqual({ rating: 4, updated_at: '2026-03-02T00:00:00.000Z' });
  });
});

describe('26 화면 문구', () => {
  const base = { online: false, pending: 0, syncing: false, rejected: 0 };
  it('온라인이면 배너 없음', () => {
    expect(offlineBannerText({ ...base, online: true })).toBeNull();
  });
  it('오프라인 배너는 대기 건수를 알려 줌', () => {
    expect(offlineBannerText(base)).toContain('연결되면 자동으로 올라가요');
    expect(offlineBannerText({ ...base, pending: 3 })).toContain('3건');
  });
  it('다시 연결됐고 올릴 것이 있을 때만 토스트', () => {
    expect(reconnectToastText(false, { ...base, online: true, pending: 2 })).toBe('2건 동기화 중');
    expect(reconnectToastText(true, { ...base, online: true, pending: 2 })).toBeNull();
    expect(reconnectToastText(false, { ...base, online: true, pending: 0 })).toBeNull();
    expect(reconnectToastText(false, { ...base, pending: 2 })).toBeNull();
  });
});

describe('summarizeWorks (v_work_summary)', () => {
  const works = new Map<string, WorkRow>([
    ['w1', { id: 'w1', type: 'movie', updated_at: '2026-01-01T00:00:00.000Z' }],
    ['w2', { id: 'w2', type: 'book', updated_at: '2026-05-01T00:00:00.000Z' }],
  ]);

  it('최신 회차 = 가장 큰 살아 있는 회차, 평균은 평점 있는 회차만 소수 첫째 자리', () => {
    const rows = summarizeWorks(
      [
        rec({ id: 'a', round: 1, rating: '4.0', created_at: '2026-01-05T00:00:00.000Z' }),
        rec({ id: 'b', round: 2, rating: 4.5, status: 'in_progress', started_date: '2026-04-01' }),
        rec({ id: 'c', round: 3, rating: 5, deleted_at: '2026-04-02T00:00:00.000Z' }),
        rec({
          id: 'd',
          round: 4,
          rating: null,
          status: 'planned',
          created_at: '2026-04-03T00:00:00.000Z',
        }),
      ],
      [],
      [],
      works,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      latest_record_id: 'd',
      latest_round: 4,
      status: 'planned',
      rating: null,
      round_count: 3,
      average_rating: 4.3,
      first_recorded_at: '2026-01-05T00:00:00.000Z',
      type: 'movie',
    });
  });

  it('리뷰는 숨김·삭제·지운 회차 제외, 문장은 삭제 제외', () => {
    const rows = summarizeWorks(
      [rec({ id: 'a' }), rec({ id: 'x', round: 2, deleted_at: '2026-04-01T00:00:00.000Z' })],
      [
        { id: 'v1', record_id: 'a', hidden: false, deleted_at: null },
        { id: 'v2', record_id: 'a', hidden: true, deleted_at: null },
        { id: 'v3', record_id: 'x', hidden: false, deleted_at: null },
        { id: 'v4', record_id: 'a', hidden: false, deleted_at: '2026-04-01T00:00:00.000Z' },
      ],
      [
        { id: 'q1', work_id: 'w1', deleted_at: null },
        { id: 'q2', work_id: 'w1', deleted_at: '2026-04-01T00:00:00.000Z' },
      ],
      works,
    );
    expect(rows[0]).toMatchObject({ review_count: 1, quote_count: 1 });
  });

  it('수정 시각은 회차와 작품 중 늦은 것, 작품 정보가 없으면 빠짐, work_id 순', () => {
    const rows = summarizeWorks(
      [rec({ id: 'b', work_id: 'w2' }), rec({ id: 'a' }), rec({ id: 'z', work_id: 'w9' })],
      [],
      [],
      works,
    );
    expect(rows.map((r) => r.work_id)).toEqual(['w1', 'w2']);
    expect(rows[1].updated_at).toBe('2026-05-01T00:00:00.000Z');
  });
});

describe('calendarRows (v_calendar_entries + 기간)', () => {
  it('기간 안 표시 회차 + 기간 전에 시작한 진행 중 회차, 날짜·id 순', () => {
    const rows = calendarRows(
      [
        rec({ id: 'b', finished_date: '2026-03-10' }),
        rec({ id: 'a', finished_date: '2026-03-10' }),
        rec({ id: 'p', status: 'planned', planned_date: '2026-03-05' }),
        rec({ id: 'old', finished_date: '2026-02-01' }),
        rec({ id: 'run', status: 'in_progress', started_date: '2026-02-20' }),
        rec({ id: 'gone', finished_date: '2026-03-02', deleted_at: '2026-03-03T00:00:00.000Z' }),
        rec({ id: 'nodate', finished_date: null }),
      ],
      '2026-03-01',
      '2026-03-31',
    );
    expect(rows.map((r) => [r.id, r.display_date])).toEqual([
      ['run', '2026-02-20'],
      ['a', '2026-03-10'],
      ['b', '2026-03-10'],
    ]);
  });
});

describe('로그아웃 · 계정 전환', () => {
  it('올리지 못한 변경이 있으면 사라진다고 확인을 받음', () => {
    expect(signOutConfirm(3)).toEqual({
      title: '아직 올리지 못한 변경 3건이 있어요.',
      message: '로그아웃하면 이 기기에서 사라져요.',
      confirmLabel: '그래도 로그아웃',
    });
    expect(signOutConfirm(0)).toEqual({ title: '로그아웃할까요?', confirmLabel: '로그아웃' });
  });

  it('대기 건이 있으면 확인했을 때만 기기 데이터를 지움', () => {
    expect(canDiscardLocal(0, false)).toBe(true);
    expect(canDiscardLocal(2, false)).toBe(false);
    expect(canDiscardLocal(2, true)).toBe(true);
  });

  it('계정마다 다른 로컬 DB 파일', () => {
    const a = localDbName('0193A1B2-0000-7000-8000-000000000001');
    expect(a).toBe('local-0193a1b2-0000-7000-8000-000000000001.db');
    expect(localDbName('0193a1b2-0000-7000-8000-000000000002')).not.toBe(a);
    expect(() => localDbName('../x')).toThrow();
    expect(() => localDbName('')).toThrow();
  });
});
