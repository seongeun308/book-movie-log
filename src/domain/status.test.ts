import { describe, expect, it } from 'vitest';

import {
  applyStatusChange,
  canWriteReview,
  createFirstRecord,
  createRound,
  datesInOrder,
  editableOtherStatuses,
  recordEditPatch,
  currentStatusDate,
  durationDays,
  latestRound,
  nextRoundNumber,
  otherStatusDates,
  reviewVisibilityChange,
  statusLabel,
  transitionTitle,
} from './status';
import type { RecordState } from './types';

const base = (over: Partial<RecordState> = {}): RecordState => ({
  id: 'r1',
  workId: 'w1',
  round: 1,
  status: 'planned',
  plannedDate: null,
  startedDate: null,
  finishedDate: null,
  rating: null,
  editionId: null,
  ...over,
});

describe('상태 라벨', () => {
  it('영화·책에 따라 문구가 다름', () => {
    expect(statusLabel('movie', 'done')).toBe('봄');
    expect(statusLabel('book', 'in_progress')).toBe('읽는 중');
    expect(statusLabel('book', 'planned')).toBe('읽을 예정');
  });
});

describe('applyStatusChange (§2.1)', () => {
  it('3/1 읽는 중 → 3/10 읽음: 이전 날짜는 보존, 현재 상태 날짜는 완료일', () => {
    const reading = base({ status: 'in_progress', startedDate: '2026-03-01' });
    const { record } = applyStatusChange(reading, { to: 'done', date: '2026-03-10' });
    expect(record.status).toBe('done');
    expect(record.startedDate).toBe('2026-03-01');
    expect(record.finishedDate).toBe('2026-03-10');
    expect(currentStatusDate(record)).toBe('2026-03-10');
    expect(record.round).toBe(1);
  });

  it('예정에서 완료로 바로 갈 수 있음 (영화 기본 경로)', () => {
    const { record } = applyStatusChange(base({ plannedDate: '2026-01-01' }), {
      to: 'done',
      date: '2026-01-05',
    });
    expect(record.status).toBe('done');
    expect(record.plannedDate).toBe('2026-01-01');
    expect(record.startedDate).toBeNull();
  });

  it('"날짜 없음"을 고르면 그 상태 날짜는 null', () => {
    const { record } = applyStatusChange(base(), { to: 'in_progress', date: null });
    expect(record.startedDate).toBeNull();
    expect(currentStatusDate(record)).toBeNull();
  });

  it('완료 → 진행 중 되돌리기: 리뷰 숨김, 완료일은 보존', () => {
    const done = base({ status: 'done', startedDate: '2026-03-01', finishedDate: '2026-03-10' });
    const { record, review } = applyStatusChange(done, { to: 'in_progress', date: '2026-03-01' });
    expect(review).toBe('hide');
    expect(record.finishedDate).toBe('2026-03-10');
    expect(currentStatusDate(record)).toBe('2026-03-01');
  });

  it('다시 완료로 바꾸면 리뷰 복원', () => {
    expect(reviewVisibilityChange('in_progress', 'done')).toBe('restore');
    expect(reviewVisibilityChange('done', 'done')).toBe('none');
    expect(reviewVisibilityChange('planned', 'in_progress')).toBe('none');
  });

  it('원본 객체를 바꾸지 않음', () => {
    const r = base();
    applyStatusChange(r, { to: 'done', date: '2026-01-01' });
    expect(r.status).toBe('planned');
  });
});

describe('리뷰 작성 조건 (§4.8)', () => {
  it('완료 회차에만', () => {
    expect(canWriteReview('done')).toBe(true);
    expect(canWriteReview('in_progress')).toBe(false);
    expect(canWriteReview('planned')).toBe(false);
  });
});

describe('시트 문구', () => {
  it('"3회차 · 읽는 중 → 읽음"', () => {
    expect(transitionTitle('book', 3, 'in_progress', 'done')).toBe('3회차 · 읽는 중 → 읽음');
    expect(transitionTitle('movie', 1, 'planned', 'planned')).toBe('1회차 · 볼 예정');
  });

  it('미니 달력에 옅게 보일 다른 상태 날짜', () => {
    const r = base({ plannedDate: '2026-02-01', startedDate: '2026-03-01' });
    expect(otherStatusDates(r, 'done')).toEqual([
      { status: 'planned', date: '2026-02-01' },
      { status: 'in_progress', date: '2026-03-01' },
    ]);
    expect(otherStatusDates(r, 'in_progress')).toEqual([{ status: 'planned', date: '2026-02-01' }]);
  });
});

describe('완독 기간', () => {
  it('시작일·완료일 포함 일수', () => {
    expect(
      durationDays({ plannedDate: null, startedDate: '2026-03-01', finishedDate: '2026-03-10' }),
    ).toBe(10);
    expect(
      durationDays({ plannedDate: null, startedDate: '2026-03-01', finishedDate: '2026-03-01' }),
    ).toBe(1);
  });
  it('날짜가 하나라도 없거나 뒤집혀 있으면 null', () => {
    expect(
      durationDays({ plannedDate: null, startedDate: null, finishedDate: '2026-03-10' }),
    ).toBeNull();
    expect(
      durationDays({ plannedDate: null, startedDate: '2026-03-10', finishedDate: '2026-03-01' }),
    ).toBeNull();
  });
});

describe('회차 (§2.3)', () => {
  it('첫 기록은 1회차, 고른 상태의 날짜만 채움', () => {
    const r = createFirstRecord({
      id: 'a',
      workId: 'w',
      status: 'planned',
      date: '2026-01-01',
      editionId: null,
    });
    expect(r.round).toBe(1);
    expect(r.plannedDate).toBe('2026-01-01');
    expect(r.startedDate).toBeNull();
  });

  it('새 회차 번호 = 최대값 + 1 (삭제된 번호 재사용 안 함)', () => {
    expect(nextRoundNumber([])).toBe(1);
    expect(nextRoundNumber([{ round: 1 }, { round: 3 }])).toBe(4);
  });

  it('새 회차는 진행 중 또는 완료로 시작, 판본을 넘겨받음', () => {
    const r = createRound([{ round: 1 }, { round: 2 }], {
      id: 'n',
      workId: 'w',
      status: 'done',
      date: '2026-05-05',
      editionId: 'ed-2',
    });
    expect(r).toMatchObject({
      round: 3,
      status: 'done',
      finishedDate: '2026-05-05',
      editionId: 'ed-2',
      rating: null,
    });
  });

  it('최신 회차는 삭제된 회차를 건너뜀', () => {
    const rounds = [
      { round: 1, deletedAt: null },
      { round: 2, deletedAt: '2026-01-01T00:00:00Z' },
    ];
    expect(latestRound(rounds)?.round).toBe(1);
    expect(latestRound([])).toBeNull();
  });
});

describe('W11 이전 상태 날짜 고치기', () => {
  it('앞 단계는 모두, 뒤 단계는 날짜가 있을 때만', () => {
    expect(editableOtherStatuses(base(), 'done')).toEqual(['planned', 'in_progress']);
    expect(editableOtherStatuses(base(), 'planned')).toEqual([]);
    expect(editableOtherStatuses(base({ finishedDate: '2026-03-10' }), 'in_progress')).toEqual([
      'planned',
      'done',
    ]);
  });

  it('날짜 순서 확인 (빈 날짜는 건너뜀)', () => {
    expect(datesInOrder(base({ startedDate: '2026-03-01', finishedDate: '2026-03-10' }))).toBe(
      true,
    );
    expect(datesInOrder(base({ plannedDate: '2026-03-05', finishedDate: '2026-03-01' }))).toBe(
      false,
    );
    expect(datesInOrder(base())).toBe(true);
  });

  it('고른 상태 날짜 + 고친 다른 날짜 + 완료일 때만 평점', () => {
    const r = base({ status: 'in_progress', startedDate: '2026-03-01', rating: 3 });
    expect(
      recordEditPatch(r, {
        status: 'done',
        date: '2026-03-10',
        otherDates: { in_progress: '2026-02-28', done: '2000-01-01' },
        rating: 4.5,
      }),
    ).toEqual({
      status: 'done',
      plannedDate: null,
      startedDate: '2026-02-28',
      finishedDate: '2026-03-10',
      rating: 4.5,
    });
    // 완료가 아니면 평점은 건드리지 않음
    const p = recordEditPatch(r, { status: 'planned', date: null, rating: 5 });
    expect(p).toEqual({
      status: 'planned',
      plannedDate: null,
      startedDate: '2026-03-01',
      finishedDate: null,
    });
  });
});
