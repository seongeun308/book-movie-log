/** 쿼리 키 모음 (IMPLEMENTATION §2.2) — 화면에서 키 문자열을 직접 쓰지 않는다 */
export const queryKeys = {
  session: ['session'] as const,
  profile: ['profile'] as const,
  search: (scope: string, query: string) => ['search', scope, query] as const,
  searchAll: ['search'] as const,
  works: {
    all: ['works'] as const,
    detail: (workId: string) => ['works', workId] as const,
    tmdbPosters: (workId: string) => ['works', workId, 'tmdb-posters'] as const,
  },
  records: {
    all: ['records'] as const,
    byWork: (workId: string) => ['records', 'work', workId] as const,
    calendar: (from: string, to: string) => ['records', 'calendar', from, to] as const,
  },
  reviews: {
    all: ['reviews'] as const,
    byWork: (workId: string) => ['reviews', 'work', workId] as const,
    feed: ['reviews', 'feed'] as const,
  },
  quotes: {
    all: ['quotes'] as const,
    byWork: (workId: string) => ['quotes', 'work', workId] as const,
    feed: ['quotes', 'feed'] as const,
  },
};
