/**
 * 올해 목표 — PLANNING §4.14 · §5 Goal / SCREENS 02 · 17 · W1 · W7.
 * 완료 수는 09 통계와 같은 규칙(domain/stats doneCounts): 회차별로 세고(같은 작품 두 번 = 2),
 * 그해 1/1~12/31 에 완료일이 있는 회차만. 날짜 없는 완료는 어느 해에도 넣지 않음.
 */
import { periodOf } from './calendar';
import { diffDays } from './date';
import { doneCounts, type DoneRound } from './stats';
import type { IsoDate, WorkType } from './types';

/** DB goals.type — 'all'(영화+책 합계)도 받지만 화면은 책·영화 각각만 씀 */
export type GoalType = WorkType | 'all';

export type Goal = { id: string; year: number; type: GoalType; target: number };

/** 목표 수 한도 — DB 는 target > 0 만 확인 */
export const GOAL_MIN = 1;
export const GOAL_MAX = 999;

/** 화면에 보이는 순서 — 책 먼저 (17 "책 · 영화") */
export const GOAL_TYPES: readonly WorkType[] = ['book', 'movie'];

export const GOAL_UNIT: Record<GoalType, string> = { book: '권', movie: '편', all: '개' };
export const GOAL_LABEL: Record<GoalType, string> = { book: '책', movie: '영화', all: '전체' };

export type GoalProgress = {
  type: WorkType;
  /** 목표가 없으면 null */
  target: number | null;
  done: number;
  /** 0~1 (넘쳐도 1). 목표가 없으면 0 */
  ratio: number;
  /** 남은 수 (넘었으면 0) */
  remaining: number;
  achieved: boolean;
};

/** 그해 책·영화 목표 진행 — GOAL_TYPES 순서 */
export function goalProgress(
  goals: readonly Goal[],
  rounds: readonly DoneRound[],
  year: number,
): GoalProgress[] {
  const counts = doneCounts(rounds, periodOf('year', `${year}-01-01`));
  return GOAL_TYPES.map((type) => {
    const goal = goals.find((g) => g.year === year && g.type === type);
    const target = goal?.target ?? null;
    const done = counts[type];
    return {
      type,
      target,
      done,
      ratio: target ? Math.min(1, done / target) : 0,
      remaining: target ? Math.max(0, target - done) : 0,
      achieved: target !== null && done >= target,
    };
  });
}

/** "21 / 30권" · 목표가 없으면 "21권 · 목표 없음" */
export function progressLabel(p: GoalProgress): string {
  const unit = GOAL_UNIT[p.type];
  return p.target === null ? `${p.done}${unit} · 목표 없음` : `${p.done} / ${p.target}${unit}`;
}

/**
 * W7 "남은 기간에 필요한 양" — 오늘을 포함해 연말까지.
 * "남은 3주 동안 한 주에 2권" / "남은 2개월 동안 한 달에 3편" / "목표를 이뤘어요" / 지난해·내년이면 null.
 */
export function paceHint(p: GoalProgress, today: IsoDate, year: number): string | null {
  if (p.target === null) return null;
  const unit = GOAL_UNIT[p.type];
  if (p.achieved) return '목표를 이뤘어요';
  if (Number(today.slice(0, 4)) !== year) return null;
  const daysLeft = diffDays(today, `${year}-12-31`) + 1;
  // 보여 주는 기간(내림) × 한 번에 필요한 양(올림)이 남은 수 이상이 되게 — "4주 × 27.8"처럼 어긋나지 않게
  if (daysLeft <= 31) return `남은 ${daysLeft}일 동안 ${p.remaining}${unit} 더`;
  if (daysLeft < 63) {
    const weeks = Math.floor(daysLeft / 7);
    return `남은 ${weeks}주 동안 한 주에 ${perUnit(p.remaining, weeks)}${unit}씩`;
  }
  const months = Math.floor(daysLeft / 30.44);
  return `남은 ${months}개월 동안 한 달에 ${perUnit(p.remaining, months)}${unit}씩`;
}

/** 한 번에 필요한 양 — 소수 첫째 자리 올림 */
const perUnit = (remaining: number, n: number) => formatPer(Math.ceil((remaining / n) * 10) / 10);

const formatPer = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** 목표 입력 — 숫자만, 1~999. 비우면 null(목표 지우기) */
export function parseGoalTarget(
  input: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const v = input.trim();
  if (!v) return { ok: true, value: null };
  if (!/^\d+$/.test(v)) return { ok: false, error: '숫자만 넣어 주세요.' };
  const n = Number(v);
  if (n < GOAL_MIN || n > GOAL_MAX) {
    return { ok: false, error: `${GOAL_MIN}~${GOAL_MAX} 사이로 넣어 주세요.` };
  }
  return { ok: true, value: n };
}
