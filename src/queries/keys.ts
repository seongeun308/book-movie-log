/** 쿼리 키 모음 (IMPLEMENTATION §2.2) — 화면에서 키 문자열을 직접 쓰지 않는다 */
export const queryKeys = {
  session: ['session'] as const,
  profile: ['profile'] as const,
  /** 18 설정 (profiles.settings) */
  settings: ['profile', 'settings'] as const,
  /** 21 내 사진 벽지의 서명 주소 */
  wallPhoto: (path: string) => ['wall-photo', path] as const,
  /** 18 알림 설정 — 기기에만 저장 (AsyncStorage) */
  reminderPrefs: ['device', 'reminder-prefs'] as const,
  /** 03 검색 — 서버엔 늘 '전체'로 묻고 범위는 화면에서 거르므로 검색어만 키 */
  search: (query: string) => ['search', 'works', query] as const,
  searchAll: ['search'] as const,
  /** W10 카드 쪽수·러닝타임 — 물은 키 목록 기준. 기록이 바뀌어도 그대로라 search 밖에 둠 */
  searchExtents: (keys: string) => ['search-extents', keys] as const,
  /** 28 · W21 영화 인물 상세 — 작품 목록의 내 상태 배지가 있어 search 아래 (기록이 바뀌면 같이 새로 받음) */
  person: (tmdbId: number) => ['search', 'person', tmdbId] as const,
  author: (key: string, name: string | null) => ['search', 'author', key, name] as const,
  works: {
    all: ['works'] as const,
    detail: (workId: string) => ['works', workId] as const,
    tmdbPosters: (workId: string) => ['works', workId, 'tmdb-posters'] as const,
    /** 소개·출연진 채우기 — detail 아래에 두면 상세를 새로 받을 때마다 같이 불려서 밖에 둠 */
    infoRefresh: (workId: string) => ['work-info-refresh', workId] as const,
    /** 목차·원작 책 채우기 — infoRefresh 와 같은 이유로 밖에 둠 */
    extrasRefresh: (workId: string) => ['work-extras-refresh', workId] as const,
  },
  records: {
    all: ['records'] as const,
    byWork: (workId: string) => ['records', 'work', workId] as const,
    calendar: (from: string, to: string) => ['records', 'calendar', from, to] as const,
    /** 08 리스트 — records.all 아래라 기록이 바뀌면 같이 새로 받음 */
    list: ['records', 'list'] as const,
    search: (query: string) => ['records', 'search', query] as const,
    /** 인물 상세 MY — 내가 기록한 영화 전부 */
    myMovies: ['records', 'my-movies'] as const,
    myBooks: ['records', 'my-books'] as const,
    /** 09 통계 — 완료한 회차 전부 */
    done: ['records', 'done'] as const,
    /** 09 · W6 한 기간 집계 (stats_overview) */
    statsOverview: (from: string | null, to: string | null, bucket: string) =>
      ['records', 'stats', from, to, bucket] as const,
    /** 09-1 · W16 전체 기간 전용 (stats_all_time) */
    statsAllTime: ['records', 'stats', 'all-time'] as const,
  },
  reviews: {
    all: ['reviews'] as const,
    byWork: (workId: string) => ['reviews', 'work', workId] as const,
    feed: ['reviews', 'feed'] as const,
  },
  /** 올해 목표 (17 · 02 · W1 · W7) */
  goals: {
    all: ['goals'] as const,
    year: (year: number) => ['goals', year] as const,
  },
  /** 찜 — 목록 하나를 검색 · 상세 · 찜한 작품이 같이 봄 (하트가 서로 어긋나지 않게) */
  favorites: ['favorites'] as const,
  quotes: {
    all: ['quotes'] as const,
    byWork: (workId: string) => ['quotes', 'work', workId] as const,
    feed: ['quotes', 'feed'] as const,
  },
};
