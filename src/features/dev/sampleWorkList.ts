import { COMMON_GENRES } from '@/domain/genre';
import type { RecordStatus } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';

/**
 * 개발용 — 08 리스트 성능 확인용 가짜 작품 n개 (항상 같은 결과).
 * DB 쪽 같은 규모 샘플은 supabase/seeds/sample_1000.sql (로컬 전용).
 */
export function makeSampleWorkList(n = 1000): WorkListItem[] {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const words = ['바다', '기억', '겨울', '도시', '여름', '편지', '고양이', '기차', '정원', '비밀'];
  const names = ['김하늘', '이도윤', '박서연', '최민준', 'Greta Gerwig', 'Haruki Murakami'];
  const publishers = ['창비', '문학동네', '민음사', '열린책들', '은행나무'];
  const colors = ['#4A5A6E', '#B49B7E', '#7891B6', '#B88A78', '#8BA185', '#706893'];
  const day = (start: number, span: number) =>
    new Date(start + Math.floor(rand() * span) * 86_400_000).toISOString().slice(0, 10);
  const since2019 = Date.UTC(2019, 0, 1);

  return Array.from({ length: n }, (_, i): WorkListItem => {
    const type = i % 2 ? 'movie' : 'book';
    const roll = rand();
    const status: RecordStatus = roll < 0.15 ? 'planned' : roll < 0.35 ? 'in_progress' : 'done';
    const rounds = i % 33 === 0 ? 3 : i % 7 === 0 ? 2 : 1;
    const date = rand() < 0.1 ? null : day(since2019, 2900);
    const roundDates = [
      ...Array.from({ length: rounds - 1 }, () => day(since2019, 2900)),
      ...(date ? [date] : []),
    ];
    const created = new Date(since2019 + Math.floor(rand() * 2900) * 86_400_000).toISOString();
    return {
      workId: `sample-${i}`,
      type,
      title: `${pick(words)}의 ${pick(words)} ${i + 1}`,
      originalTitle: null,
      creators: [pick(names)],
      publisher: type === 'book' ? pick(publishers) : null,
      genres: [pick(COMMON_GENRES).id],
      releaseDate: day(Date.UTC(1960, 0, 1), 24_000),
      coverUrl: null,
      palette: [pick(colors)],
      latestRecordId: `sample-record-${i}`,
      latestRound: rounds,
      status,
      rating: status === 'done' && rand() < 0.8 ? Math.ceil(rand() * 10) / 2 : null,
      statusDate: date,
      roundCount: rounds,
      reviewCount: rand() < 0.25 ? 1 : 0,
      quoteCount: rand() < 0.2 ? Math.ceil(rand() * 3) : 0,
      firstRecordedAt: created,
      lastActivityAt: created,
      roundDates,
      tags: rand() < 0.1 ? [pick(words)] : [],
    };
  });
}
