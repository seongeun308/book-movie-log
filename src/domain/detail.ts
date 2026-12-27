/**
 * 04 작품 상세 · 05 상태 변경에 쓰는 표시 규칙 — SCREENS 04, 05
 */
import type { DefaultDate } from './settings';
import { DATE_FIELD, statusLabel } from './status';
import type { IsoDate, RecordDates, RecordStatus, WorkType } from './types';

/** "2026.12.01" */
export function formatDotDate(d: IsoDate): string {
  return d.replaceAll('-', '.');
}

/** "12월 1일" */
export function formatMonthDay(d: IsoDate): string {
  return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
}

export type EditionInfo = {
  id: string;
  publisher: string | null;
  publishedDate: IsoDate | null;
  editionLabel: string | null;
};

/** 판본 하나를 짧게: "민음사 2009", "리커버 2019" */
export function editionShortLabel(e: EditionInfo): string {
  const name = e.editionLabel ?? e.publisher ?? '판본';
  const year = e.publishedDate?.slice(0, 4);
  return year ? `${name} ${year}` : name;
}

/**
 * 회차마다 판본이 다를 때만 "민음사 2009 · 리커버 2019" (회차 순, 중복 제외).
 * 판본이 하나뿐이거나 판본 정보가 없으면 null.
 */
export function editionLine(
  rounds: readonly { round: number; editionId: string | null }[],
  editions: readonly EditionInfo[],
): string | null {
  const byId = new Map(editions.map((e) => [e.id, e]));
  const seen: string[] = [];
  for (const r of [...rounds].sort((a, b) => a.round - b.round)) {
    if (r.editionId && byId.has(r.editionId) && !seen.includes(r.editionId)) seen.push(r.editionId);
  }
  if (seen.length < 2) return null;
  return seen.map((id) => editionShortLabel(byId.get(id)!)).join(' · ');
}

/**
 * 상세에 보일 판본 — 회차를 골랐으면 그 회차의 판본.
 * 아직 기록이 없으면 표지가 있는 첫 판본, 없으면 첫 판본: 책 표지는 판본에만 있어 고르지 않으면 표지가 비고,
 * 여기서 시작하는 첫 기록도 같은 판본으로 저장해 보던 표지가 바뀌지 않게 함.
 */
export function detailEdition<T extends { id: string; coverUrl: string | null }>(
  selected: { editionId: string | null } | null | undefined,
  editions: readonly T[],
): T | null {
  if (selected) return editions.find((e) => e.id === selected.editionId) ?? null;
  return editions.find((e) => e.coverUrl) ?? editions[0] ?? null;
}

export type TimelineEntry = { status: RecordStatus; label: string; date: IsoDate };

/** 상태별 날짜 타임라인 — 날짜가 있는 것만, 예정 → 진행 중 → 완료 순 */
export function statusTimeline(type: WorkType, record: RecordDates): TimelineEntry[] {
  return (['planned', 'in_progress', 'done'] as const)
    .map((s) => ({ status: s, label: statusLabel(type, s), date: record[DATE_FIELD[s]] }))
    .filter((e): e is TimelineEntry => e.date !== null);
}

export type DateChoice = 'today' | 'pick' | 'none';

/**
 * 상태 시트의 날짜 기본값. 고른 상태에 이미 날짜가 있으면 그 날짜(수정),
 * 없으면 설정의 기본 날짜 — 오늘(PLANNING §2.1 기본값) 또는 날짜 없음 (18 설정).
 */
export function defaultDateChoice(
  record: RecordDates | null,
  status: RecordStatus,
  today: IsoDate,
  fallback: DefaultDate = 'today',
): { choice: DateChoice; date: IsoDate } {
  const existing = record?.[DATE_FIELD[status]] ?? null;
  if (existing && existing !== today) return { choice: 'pick', date: existing };
  if (existing) return { choice: 'today', date: today };
  return { choice: fallback, date: today };
}

export function resolveDate(choice: DateChoice, picked: IsoDate, today: IsoDate): IsoDate | null {
  return choice === 'today' ? today : choice === 'pick' ? picked : null;
}

/**
 * 회차 기간 한 줄 (W3 회차 카드 · W12 지난 회차 목록).
 * 시작~완료 → "2026.03.01 ~ 03.10"(같은 해면 뒤쪽 연도 생략), 진행 중 → "2026.03.01 ~",
 * 그 밖에는 현재 상태 날짜 하나, 날짜가 하나도 없으면 null.
 */
export function roundPeriod(record: RecordDates & { status: RecordStatus }): string | null {
  const { startedDate: s, finishedDate: f } = record;
  if (record.status === 'done' && s && f && s <= f) {
    const end = s.slice(0, 4) === f.slice(0, 4) ? formatDotDate(f).slice(5) : formatDotDate(f);
    return `${formatDotDate(s)} ~ ${end}`;
  }
  if (record.status === 'in_progress' && s) return `${formatDotDate(s)} ~`;
  const current = record[DATE_FIELD[record.status]];
  return current ? formatDotDate(current) : null;
}

// ───────────────────────── 작품 정보 (04 · W3 아래쪽) ─────────────────────────

/** TMDB 제작 국가(ISO 3166-1) → 한국어. KOBIS 는 이미 한국어 이름이라 그대로, 모르는 코드도 그대로 */
const COUNTRY_NAMES: Record<string, string> = {
  KR: '한국',
  US: '미국',
  JP: '일본',
  CN: '중국',
  HK: '홍콩',
  TW: '대만',
  GB: '영국',
  FR: '프랑스',
  DE: '독일',
  IT: '이탈리아',
  ES: '스페인',
  CA: '캐나다',
  AU: '호주',
  NZ: '뉴질랜드',
  IN: '인도',
  TH: '태국',
  SE: '스웨덴',
  DK: '덴마크',
  NO: '노르웨이',
  FI: '핀란드',
  BE: '벨기에',
  NL: '네덜란드',
  IE: '아일랜드',
  AT: '오스트리아',
  CH: '스위스',
  PL: '폴란드',
  RU: '러시아',
  MX: '멕시코',
  BR: '브라질',
  AR: '아르헨티나',
  IR: '이란',
  TR: '튀르키예',
};

export function countryName(country: string | null): string | null {
  if (!country) return null;
  return COUNTRY_NAMES[country.toUpperCase()] ?? country;
}

export type InfoRow = { label: string; value: string };

/**
 * 기본 정보 표 — 값이 있는 줄만. 제목은 화면 위에 이미 있으므로 원제부터.
 * 영화: 원제 · 개봉 · 상영 시간 · 국가 / 책: 원제 · 출판사 · 출간일 · 쪽수 · 판본 · ISBN (선택 회차의 판본 기준)
 */
export function basicInfoRows(
  work: {
    type: WorkType;
    title: string;
    originalTitle: string | null;
    releaseDate: IsoDate | null;
    runtime: number | null;
    country: string | null;
  },
  edition: {
    publisher: string | null;
    publishedDate: IsoDate | null;
    pageCount: number | null;
    editionLabel: string | null;
    isbn13: string | null;
  } | null,
): InfoRow[] {
  const original =
    work.originalTitle && work.originalTitle !== work.title ? work.originalTitle : null;
  const rows: [string, string | null | undefined][] =
    work.type === 'movie'
      ? [
          ['원제', original],
          ['개봉', work.releaseDate && formatDotDate(work.releaseDate)],
          ['상영 시간', work.runtime ? `${work.runtime}분` : null],
          ['국가', countryName(work.country)],
        ]
      : [
          ['원제', original],
          ['출판사', edition?.publisher],
          [
            '출간일',
            (edition?.publishedDate ?? work.releaseDate) &&
              formatDotDate((edition?.publishedDate ?? work.releaseDate)!),
          ],
          ['쪽수', edition?.pageCount ? `${edition.pageCount}쪽` : null],
          ['판본', edition?.editionLabel],
          ['ISBN', edition?.isbn13],
        ];
  return rows
    .filter((r): r is [string, string] => !!r[1])
    .map(([label, value]) => ({ label, value }));
}

/** 작품 소개를 처음에 접어 둘 만큼 긴지 (대략 앱 4~5줄) */
export const OVERVIEW_FOLD_CHARS = 160;

export function isLongOverview(text: string): boolean {
  return text.length > OVERVIEW_FOLD_CHARS;
}
