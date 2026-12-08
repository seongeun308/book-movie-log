/**
 * 연말 리캡 — "올해의 기록 리캡" (PLANNING §4.10 · §4.13 '기간 리캡', SCREENS 18 알림).
 * 그해 완료한 회차로 넘겨 보는 요약을 만든다. 세는 규칙은 09 통계와 같음:
 * 완료 수는 회차마다(같은 작품을 두 번 끝내면 2), 장르 · 평점 · 타일은 작품마다 한 번.
 * 완료일이 없는 회차는 어느 해에도 넣지 않음(§2.1).
 */
import { diffDays } from './date';
import { backgroundChoices, pickTextColor } from './exportCard';
import type { CommonGenre } from './genreMap';
import type { DoneRound } from './stats';
import type { IsoDate, WorkType } from './types';

/** 완료 회차 + 리캡에 필요한 값 (저장소 fetchDoneRounds) */
export type RecapRound = DoneRound & {
  workId: string;
  round: number;
  startedDate: IsoDate | null;
  rating: number | null;
};

/** 작품 정보 (리스트 행에서) */
export type RecapWork = {
  workId: string;
  type: WorkType;
  title: string;
  genres: CommonGenre[];
  palette: string[] | null;
  pageCount?: number | null;
};

export type RecapMonth = { month: number; movie: number; book: number };
export type RecapTile = {
  workId: string;
  type: WorkType;
  title: string;
  color: string;
  text: string;
};
export type RecapRated = { workId: string; type: WorkType; title: string; rating: number };

export type YearRecap = {
  year: number;
  /** 완료 회차 수 */
  movies: number;
  books: number;
  total: number;
  /** 한 번 이상 끝낸 작품 수 */
  movieWorks: number;
  bookWorks: number;
  /** 다시 보고 다시 읽은 회차 (그해 안에서 두 번째 이상 회차) */
  rewatches: number;
  months: RecapMonth[];
  /** 가장 많이 끝낸 달 (같으면 앞 달) */
  busiestMonth: { month: number; n: number } | null;
  /** 많이 본 장르 Top 3 — 작품마다 한 번 */
  genres: { genre: CommonGenre; n: number }[];
  /** 별점 높은 작품 Top 5 — 작품의 그해 마지막 평점 */
  topRated: RecapRated[];
  /** 가장 오래 걸린 책 — 시작일 · 완료일이 모두 있는 회차 */
  longestBook: { workId: string; title: string; days: number } | null;
  /** 끝낸 책 쪽수 합 (판본 쪽수를 아는 것만) */
  pages: number;
  first: { workId: string; title: string; date: IsoDate } | null;
  last: { workId: string; title: string; date: IsoDate } | null;
  /** 끝낸 순서대로 작품마다 한 칸 — 대표색 + 제목 */
  tiles: RecapTile[];
};

const yearOf = (d: IsoDate) => Number(d.slice(0, 4));

/** 그해 리캡 — works 에 없는 작품(지워진 작품 등)의 회차는 뺌 */
export function buildYearRecap(
  year: number,
  rounds: readonly RecapRound[],
  works: readonly RecapWork[],
): YearRecap {
  const byId = new Map(works.map((w) => [w.workId, w]));
  const inYear = rounds
    .filter((r) => r.finishedDate && yearOf(r.finishedDate) === year && byId.has(r.workId))
    .sort(
      (a, b) =>
        a.finishedDate!.localeCompare(b.finishedDate!) ||
        a.workId.localeCompare(b.workId) ||
        a.round - b.round,
    );

  const months: RecapMonth[] = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    movie: 0,
    book: 0,
  }));
  const seen = new Map<string, RecapRound[]>();
  let pages = 0;
  let longest: YearRecap['longestBook'] = null;

  for (const r of inYear) {
    const w = byId.get(r.workId)!;
    months[Number(r.finishedDate!.slice(5, 7)) - 1][w.type] += 1;
    seen.set(r.workId, [...(seen.get(r.workId) ?? []), r]);
    if (w.type === 'book') {
      if (w.pageCount && w.pageCount > 0) pages += w.pageCount;
      if (r.startedDate && r.startedDate <= r.finishedDate!) {
        const days = diffDays(r.startedDate, r.finishedDate!) + 1;
        if (!longest || days > longest.days) longest = { workId: w.workId, title: w.title, days };
      }
    }
  }

  const movies = inYear.filter((r) => byId.get(r.workId)!.type === 'movie').length;
  const books = inYear.length - movies;

  let busiestMonth: YearRecap['busiestMonth'] = null;
  for (const m of months) {
    const n = m.movie + m.book;
    if (n > 0 && (!busiestMonth || n > busiestMonth.n)) busiestMonth = { month: m.month, n };
  }

  const genreCount = new Map<CommonGenre, number>();
  const rated: (RecapRated & { at: IsoDate })[] = [];
  const tiles: RecapTile[] = [];
  let movieWorks = 0;
  let rewatches = 0;
  for (const [workId, rs] of seen) {
    const w = byId.get(workId)!;
    if (w.type === 'movie') movieWorks += 1;
    rewatches += rs.length - 1;
    for (const g of new Set(w.genres)) genreCount.set(g, (genreCount.get(g) ?? 0) + 1);
    const withRating = rs.filter((r) => r.rating != null);
    const latest = withRating[withRating.length - 1];
    if (latest) {
      rated.push({
        workId,
        type: w.type,
        title: w.title,
        rating: latest.rating!,
        at: latest.finishedDate!,
      });
    }
    const color = backgroundChoices(w.palette, w.type)[0]!;
    tiles.push({ workId, type: w.type, title: w.title, color, text: pickTextColor([color]) });
  }

  const genres = [...genreCount]
    .map(([genre, n]) => ({ genre, n }))
    .filter((g) => g.genre !== 'etc')
    .sort((a, b) => b.n - a.n || a.genre.localeCompare(b.genre))
    .slice(0, 3);

  const topRated = rated
    .sort((a, b) => b.rating - a.rating || b.at.localeCompare(a.at))
    .slice(0, 5)
    .map(({ at: _at, ...r }) => r);

  const point = (r: RecapRound | undefined) =>
    r ? { workId: r.workId, title: byId.get(r.workId)!.title, date: r.finishedDate! } : null;

  return {
    year,
    movies,
    books,
    total: inYear.length,
    movieWorks,
    bookWorks: seen.size - movieWorks,
    rewatches,
    months,
    busiestMonth,
    genres,
    topRated,
    longestBook: longest,
    pages,
    first: point(inYear[0]),
    last: point(inYear[inYear.length - 1]),
    tiles,
  };
}

/** 고를 수 있는 해 — 완료 기록이 있는 해 + 올해, 최근 해부터 */
export function recapYears(rounds: readonly DoneRound[], today: IsoDate): number[] {
  const years = new Set<number>([yearOf(today)]);
  for (const r of rounds) if (r.finishedDate) years.add(yearOf(r.finishedDate));
  return [...years].sort((a, b) => b - a);
}

/**
 * 처음 보여 줄 해 — 주소로 받은 해가 있으면 그것, 아니면 올해.
 * 1월에는 아직 올해 기록이 적으니 지난해 기록이 있으면 지난해.
 */
export function defaultRecapYear(
  requested: unknown,
  rounds: readonly DoneRound[],
  today: IsoDate,
): number {
  const n = Number(requested);
  if (Number.isInteger(n) && n >= 1900 && n <= yearOf(today)) return n;
  const year = yearOf(today);
  if (
    today.slice(5, 7) === '01' &&
    rounds.some((r) => r.finishedDate && yearOf(r.finishedDate) === year - 1)
  )
    return year - 1;
  return year;
}

/** 카드 · 공유 이미지에 넣는 타일 수 — 넘치면 "외 N편" */
export const RECAP_TILE_LIMIT = 24;

/** "영화 32편 · 책 18권" (없는 쪽은 뺌) */
export function recapCountLine(r: Pick<YearRecap, 'movies' | 'books'>): string {
  const parts = [];
  if (r.movies) parts.push(`영화 ${r.movies}편`);
  if (r.books) parts.push(`책 ${r.books}권`);
  return parts.join(' · ') || '아직 끝낸 기록이 없어요';
}

export function recapFileName(year: number, today: IsoDate): string {
  return `book-movie-log-recap-${year}-${today.replaceAll('-', '')}.png`;
}
