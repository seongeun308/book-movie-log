/**
 * 09 · 09-1 · W6 · W16 통계 확장 (Phase 2 ④) — 집계 RPC(stats_overview · stats_all_time) 결과를
 * 화면에 그릴 모양으로 바꾸는 순수 함수. SCREENS 09 "장르 시각화 규칙"과 결정 #8을 여기서 판단.
 *
 * 세는 단위 (DB 함수 20261212000000_stats_rpc.sql 과 같음):
 *  - 완료 수·관람 시간·쪽수·추이: 회차마다 (§2.3)
 *  - 장르·감독·작가·평점: 작품마다 한 번. 평점은 작품당 대표 평점 하나 (representativeRatings)
 */
import { periodOf, type Period, type TypeFilter } from './calendar';
import { genreName, type CommonGenre } from './genre';
import { recordSpan, type StatsPeriod, type StatsPeriodKind } from './stats';
import type { IsoDate, WorkType } from './types';

// ───────────────────────── RPC 결과 모양 ─────────────────────────

export type TypeTotals = {
  type: WorkType;
  /** 완료 회차 수 */
  rounds: number;
  /** 완료한 작품 수 (여러 번 끝낸 작품은 1) */
  works: number;
  /** 영화 러닝타임 합 (분) */
  minutes: number;
  /** 책 쪽수 합 (그 회차 판본 쪽수) */
  pages: number;
  /** 완독 평균 일수 (시작~완료, 시작일 포함) — 시작일이 있는 책만. 없으면 null */
  readDays: number | null;
};

export type TimelineRow = { bucket: IsoDate; type: WorkType; n: number };
export type GenreRow = { genre: CommonGenre; type: WorkType; n: number };
export type PersonRow = { role: 'director' | 'author'; name: string; n: number };
export type RatingRow = { type: WorkType; rating: number; n: number };

/** 표지와 함께 보여 줄 작품 한 줄 (★5.0 · 여러 번 찾은 작품) */
export type StatWork = {
  workId: string;
  type: WorkType;
  title: string;
  creator: string | null;
  coverUri: string | null;
  coverCacheKey?: string;
  /** 여러 번 찾은 작품의 회차 수 */
  rounds?: number;
};

export type StatsOverview = {
  totals: TypeTotals[];
  timeline: TimelineRow[];
  genres: GenreRow[];
  people: PersonRow[];
  ratings: RatingRow[];
  fiveStar: StatWork[];
};

export type Milestone = {
  nth: number;
  workId: string;
  type: WorkType;
  title: string;
  date: IsoDate;
};

export type StatsAllTime = {
  firstDate: IsoDate | null;
  reviews: number;
  quotes: number;
  milestones: Milestone[];
  revisited: StatWork[];
  longest: {
    workId: string;
    title: string;
    startedDate: IsoDate;
    finishedDate: IsoDate;
    days: number;
  } | null;
  busiest: { date: IsoDate; n: number; movie: number; book: number } | null;
};

const typesOf = (scope: TypeFilter): WorkType[] => (scope === 'all' ? ['movie', 'book'] : [scope]);
const inScope = (scope: TypeFilter, type: WorkType) => scope === 'all' || scope === type;

// ───────────────────────── 대표 평점 (결정 #8) ─────────────────────────

export type RatedRound = { workId: string; round: number; rating: number | null };

/**
 * 작품당 대표 평점 — 그 기간에 센 완료 회차 중 평점이 있는 가장 최근 회차(round 가 가장 큰 것)의 평점.
 * 결정 #8 "대표 평점 = 최신 회차 평점"을 기간 안으로 좁힌 것: 그해 통계에 이듬해 다시 본 평점이 섞이지 않고,
 * 다시 보는 중(평점 없음)이라고 앞 회차 평점이 빠지지도 않게. 평점이 하나도 없으면 null.
 * DB stats_overview 의 works_in.rating 과 같은 규칙.
 */
export function representativeRatings(rounds: readonly RatedRound[]): Map<string, number | null> {
  const best = new Map<string, { round: number; rating: number | null }>();
  for (const r of rounds) {
    const cur = best.get(r.workId);
    if (!cur) {
      best.set(r.workId, { round: r.rating == null ? -Infinity : r.round, rating: r.rating });
    } else if (r.rating != null && r.round > cur.round) {
      best.set(r.workId, { round: r.round, rating: r.rating });
    }
  }
  return new Map([...best].map(([id, v]) => [id, v.rating]));
}

// ───────────────────────── 요약 카드 ─────────────────────────

export type Summary = {
  movie: { rounds: number; minutes: number };
  book: { rounds: number; pages: number; readDays: number | null };
  /** 대표 평점 평균 (소수 1자리) — 평점 있는 작품이 없으면 null */
  avgRating: number | null;
  ratedWorks: number;
};

export function summaryOf(o: StatsOverview, scope: TypeFilter): Summary {
  const t = (type: WorkType) => o.totals.find((x) => x.type === type);
  const hist = ratingHistogram(o.ratings, scope);
  return {
    movie: { rounds: t('movie')?.rounds ?? 0, minutes: t('movie')?.minutes ?? 0 },
    book: {
      rounds: t('book')?.rounds ?? 0,
      pages: t('book')?.pages ?? 0,
      readDays: t('book')?.readDays ?? null,
    },
    avgRating: hist.average,
    ratedWorks: hist.total,
  };
}

/** 관람 시간 — "45분" · "3시간 20분" · "87시간" (10시간 넘으면 분은 버림) */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h >= 10 || m === 0) return `${h.toLocaleString('ko-KR')}시간`;
  return `${h}시간 ${m}분`;
}

/** 쪽수 — "17,767쪽" */
export const formatPages = (pages: number) => `${pages.toLocaleString('ko-KR')}쪽`;

// ───────────────────────── 기록 추이 (꺾은선) ─────────────────────────

export type Bucket = 'day' | 'month' | 'year';

/** 추이 묶음 — 주·월은 하루씩, 년은 한 달씩, 전체는 한 해씩 (RPC p_bucket) */
export function bucketOf(kind: StatsPeriodKind): Bucket {
  return kind === 'year' ? 'month' : kind === 'all' ? 'year' : 'day';
}

export type TrendPoint = { key: IsoDate; label: string; movie: number; book: number };

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * 꺾은선 점 — 기간의 모든 칸을 0으로 채우고, 오늘이 든 칸에서 끝냄(미래는 그리지 않음).
 * 년: 1~12월(올해면 이번 달까지), 월·주: 날마다. 오늘보다 뒤에서 시작하는 기간은 빈 배열.
 */
export function trendPoints(
  rows: readonly TimelineRow[],
  period: Period,
  today: IsoDate,
): TrendPoint[] {
  const keys: { key: IsoDate; label: string }[] = [];
  if (period.view === 'year') {
    const y = period.from.slice(0, 4);
    for (let m = 1; m <= 12; m++) {
      const key = `${y}-${pad2(m)}-01`;
      if (key > today) break;
      keys.push({ key, label: `${m}월` });
    }
  } else {
    for (let d = period.from; d <= period.to && d <= today; d = nextDay(d)) {
      keys.push({ key: d, label: `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}` });
    }
  }
  const at = new Map(keys.map((k) => [k.key, { ...k, movie: 0, book: 0 }]));
  for (const r of rows) {
    const p = at.get(r.bucket);
    if (p) p[r.type] += r.n;
  }
  return [...at.values()];
}

function nextDay(d: IsoDate): IsoDate {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, day + 1));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

/** 처음 골라 둘 점 — 기록이 있는 마지막 칸(고른 종류만 셈). 하나도 없으면 마지막 칸 */
export function initialPoint(points: readonly TrendPoint[], scope: TypeFilter): number {
  const types = typesOf(scope);
  const last = points.findLastIndex((p) => types.some((t) => p[t] > 0));
  return last >= 0 ? last : points.length - 1;
}

/** 점 하나 설명 — "11월 · 영화 4편 · 책 2권" (범위가 하나면 그 종류만) */
export function pointText(p: TrendPoint, scope: TypeFilter, view: Period['view']): string {
  const head =
    view === 'year' ? p.label : `${Number(p.key.slice(5, 7))}월 ${Number(p.key.slice(8, 10))}일`;
  const parts = typesOf(scope).map((t) => (t === 'movie' ? `영화 ${p.movie}편` : `책 ${p.book}권`));
  return [head, ...parts].join(' · ');
}

/** 추이 제목 — 년은 "월별 기록", 주·월은 "날짜별 기록" */
export const trendTitle = (view: Period['view']) => (view === 'year' ? '월별 기록' : '날짜별 기록');

// ───────────────────────── 장르 ─────────────────────────

export type GenreSlice = { genre: CommonGenre; name: string; n: number; ratio: number };

/**
 * 도넛 (범위 영화 또는 책) — 상위 4개 장르 + 기타(최대 5조각). '기타' 장르와 5위 아래는 한 조각으로 합침.
 * ratio 는 조각 합 기준(작품 하나가 장르 여럿이면 각각 셈 — 범례 개수와 비율이 맞게).
 */
export function genreDonut(rows: readonly GenreRow[], type: WorkType, top = 4): GenreSlice[] {
  const named = rows
    .filter((r) => r.type === type && r.genre !== 'etc' && r.n > 0)
    .sort((a, b) => b.n - a.n || a.genre.localeCompare(b.genre));
  const head = named.slice(0, top);
  const rest =
    named.slice(top).reduce((s, r) => s + r.n, 0) +
    rows.filter((r) => r.type === type && r.genre === 'etc').reduce((s, r) => s + r.n, 0);
  const slices = head.map((r) => ({ genre: r.genre, n: r.n }));
  if (rest > 0) slices.push({ genre: 'etc', n: rest });
  const sum = slices.reduce((s, x) => s + x.n, 0);
  return slices.map((x) => ({ ...x, name: genreName(x.genre), ratio: sum ? x.n / sum : 0 }));
}

export type GenreMix = {
  genre: CommonGenre;
  name: string;
  movie: number;
  book: number;
  total: number;
};

/** 장르별 영화 · 책 개수 — 많은 순 ('기타'는 맨 뒤) */
export function genreMix(rows: readonly GenreRow[]): GenreMix[] {
  const by = new Map<CommonGenre, GenreMix>();
  for (const r of rows) {
    const g = by.get(r.genre) ?? {
      genre: r.genre,
      name: genreName(r.genre),
      movie: 0,
      book: 0,
      total: 0,
    };
    g[r.type] += r.n;
    g.total += r.n;
    by.set(r.genre, g);
  }
  return [...by.values()].sort(
    (a, b) =>
      Number(a.genre === 'etc') - Number(b.genre === 'etc') ||
      b.total - a.total ||
      a.genre.localeCompare(b.genre),
  );
}

/**
 * 같이 있는 장르 (09 범위 "전체") — 영화와 책 모두에 있는 공통 장르를 영화/책 비율 막대로.
 * '기타'는 장르가 아니라 뺌.
 */
export function sharedGenres(rows: readonly GenreRow[], limit = 6): GenreMix[] {
  return genreMix(rows)
    .filter((g) => g.genre !== 'etc' && g.movie > 0 && g.book > 0)
    .slice(0, limit);
}

/** 취향 키워드 — 범위 안에서 많이 본 공통 장르 이름 상위 3개 ('기타' 제외) */
export function tasteKeywords(rows: readonly GenreRow[], scope: TypeFilter, limit = 3): string[] {
  return genreMix(rows.filter((r) => inScope(scope, r.type)))
    .filter((g) => g.genre !== 'etc')
    .slice(0, limit)
    .map((g) => g.name);
}

// ───────────────────────── 감독 · 작가 ─────────────────────────

/** 자주 본 감독 / 자주 읽은 작가 — RPC 가 이미 많은 순(같으면 최근 순). 한 작품뿐인 사람은 뺌 */
export function topPeople(
  rows: readonly PersonRow[],
  role: PersonRow['role'],
  limit = 5,
): PersonRow[] {
  return rows.filter((r) => r.role === role && r.n >= 2).slice(0, limit);
}

// ───────────────────────── 평점 분포 ─────────────────────────

export const RATING_STEPS: readonly number[] = Array.from({ length: 10 }, (_, i) => (i + 1) / 2);

export type RatingHistogram = {
  bins: { rating: number; n: number }[];
  total: number;
  average: number | null;
  max: number;
};

/** 0.5~5.0 히스토그램 + 평균 (작품당 대표 평점 하나) */
export function ratingHistogram(rows: readonly RatingRow[], scope: TypeFilter): RatingHistogram {
  const bins = RATING_STEPS.map((rating) => ({ rating, n: 0 }));
  let total = 0;
  let sum = 0;
  for (const r of rows) {
    if (!inScope(scope, r.type)) continue;
    const bin = bins[Math.round(r.rating * 2) - 1];
    if (!bin) continue;
    bin.n += r.n;
    total += r.n;
    sum += r.rating * r.n;
  }
  return {
    bins,
    total,
    average: total ? Math.round((sum / total) * 10) / 10 : null,
    max: Math.max(0, ...bins.map((b) => b.n)),
  };
}

// ───────────────────────── 09-1 전체 기간 ─────────────────────────

export type YearBar = {
  year: number;
  movie: number;
  book: number;
  total: number;
  current: boolean;
};

/** 연도별 쌓은 막대 — 첫 기록한 해부터 올해까지 빈 해도 0으로 */
export function yearBars(rows: readonly TimelineRow[], today: IsoDate): YearBar[] {
  const thisYear = Number(today.slice(0, 4));
  const years = rows.map((r) => Number(r.bucket.slice(0, 4))).filter((y) => y <= thisYear);
  if (!years.length) return [];
  const first = Math.min(...years);
  const out: YearBar[] = [];
  for (let y = first; y <= thisYear; y++) {
    out.push({ year: y, movie: 0, book: 0, total: 0, current: y === thisYear });
  }
  for (const r of rows) {
    const bar = out[Number(r.bucket.slice(0, 4)) - first];
    if (!bar) continue;
    bar[r.type] += r.n;
    bar.total += r.n;
  }
  return out;
}

/** 막대를 누르면 그해 연간 통계로 */
export const yearPeriod = (year: number): StatsPeriod => periodOf('year', `${year}-01-01`);

/** W16 머리 — "2019년 8월 1일 첫 기록부터 · 7년 3개월" (09-1 은 stats.allPeriodLabel 의 짧은 꼴) */
export function firstRecordLong(firstDate: IsoDate | null, today: IsoDate): string {
  if (!firstDate) return '전체 기간';
  const [y, m, d] = firstDate.split('-').map(Number) as [number, number, number];
  const span = recordSpan(firstDate, today);
  return `${y}년 ${m}월 ${d}일 첫 기록부터${span ? ` · ${span}` : ''}`;
}

export type Moment = { key: string; label: string; title: string; sub: string; workId?: string };

const shortDate = (d: IsoDate) => `${d.slice(0, 4)}.${d.slice(5, 7)}.${d.slice(8, 10)}`;

/**
 * 기록의 순간들 — 첫 기록 · 100번째 기록 · 가장 오래 읽은 책 · 하루에 가장 많이 본 날 · 200번째 · 그 뒤 이정표.
 * 번째는 완료일 순(날짜 없는 완료는 순서를 몰라 뺌). 범위 영화/책이면 그 종류와 맞지 않는 순간은 뺌.
 */
export function momentsOf(a: StatsAllTime, scope: TypeFilter = 'all'): Moment[] {
  const ms = a.milestones.filter((m) => scope === 'all' || m.type === scope);
  const milestone = (m: Milestone): Moment => ({
    key: `nth-${m.nth}`,
    label: m.nth === 1 ? '첫 기록' : `${m.nth}번째 기록`,
    title: m.title,
    sub: shortDate(m.date),
    workId: m.workId,
  });
  const out: Moment[] = [];
  const first = scope === 'all' ? ms.find((m) => m.nth === 1) : undefined;
  if (first) out.push(milestone(first));
  const hundred = scope === 'all' ? ms.find((m) => m.nth === 100) : undefined;
  if (hundred) out.push(milestone(hundred));
  if (a.longest && scope !== 'movie') {
    out.push({
      key: 'longest',
      label: '가장 오래 읽은 책',
      title: a.longest.title,
      sub: `${a.longest.days.toLocaleString('ko-KR')}일 · ${shortDate(a.longest.startedDate)} – ${shortDate(a.longest.finishedDate)}`,
      workId: a.longest.workId,
    });
  }
  if (a.busiest && a.busiest.n >= 2 && scope === 'all') {
    const parts = [
      a.busiest.movie ? `영화 ${a.busiest.movie}편` : '',
      a.busiest.book ? `책 ${a.busiest.book}권` : '',
    ].filter(Boolean);
    out.push({
      key: 'busiest',
      label: '하루에 가장 많이 본 날',
      title: `${Number(a.busiest.date.slice(5, 7))}월 ${Number(a.busiest.date.slice(8, 10))}일 · ${a.busiest.n}개`,
      sub: `${a.busiest.date.slice(0, 4)}년 · ${parts.join(' · ')}`,
    });
  }
  if (scope === 'all') for (const m of ms) if (m.nth >= 200) out.push(milestone(m));
  return out;
}

/** 전체 기간 요약의 "남긴 기록" — "리뷰 253 · 문장 449" */
export const traceText = (a: Pick<StatsAllTime, 'reviews' | 'quotes'>) =>
  `리뷰 ${a.reviews.toLocaleString('ko-KR')} · 문장 ${a.quotes.toLocaleString('ko-KR')}`;
