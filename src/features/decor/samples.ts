import type { WorkListItem } from '@/domain/workList';

/** 미리보기에 거는 수 */
/** 두 줄 — 살롱 · 큰 액자가 섞이는 모습이 보이게 */
const MOVIES = 12;
const BOOKS = 14;

const blank = (workId: string, type: WorkListItem['type']): WorkListItem => ({
  workId,
  type,
  title: '',
  originalTitle: null,
  creators: [],
  publisher: null,
  genres: [],
  releaseDate: null,
  coverUrl: null,
  palette: null,
  latestRecordId: workId,
  latestRound: 1,
  status: 'done',
  rating: null,
  statusDate: null,
  roundCount: 1,
  reviewCount: 0,
  quoteCount: 0,
  firstRecordedAt: '',
  lastActivityAt: '',
  roundDates: [],
  tags: [],
});

/** 기록이 적을 때 채우는 견본 — 두 번 본 배지 · 볼 예정 스티커 · 큰 액자(별 5) · 읽는 중 책갈피가 보이게 */
const SAMPLE_MOVIES: WorkListItem[] = [
  { ...blank('sample-m1', 'movie'), title: '여름의 끝', palette: ['#5A7A8C'], rating: 5 },
  { ...blank('sample-m2', 'movie'), title: '밤의 도시', palette: ['#3E3A5C'], roundCount: 2 },
  { ...blank('sample-m3', 'movie'), title: '바다로', palette: ['#B98A5E'] },
  { ...blank('sample-m4', 'movie'), title: '두 번째 계절', palette: ['#7C8F6A'], status: 'planned' },
  { ...blank('sample-m5', 'movie'), title: '창가의 오후', palette: ['#A3767C'] },
  { ...blank('sample-m6', 'movie'), title: '먼 불빛', palette: ['#2F4A5C'] },
  { ...blank('sample-m7', 'movie'), title: '모래 시계', palette: ['#C2A667'] },
  { ...blank('sample-m8', 'movie'), title: '정원사', palette: ['#5E6B4E'] },
  { ...blank('sample-m9', 'movie'), title: '낮은 하늘', palette: ['#8BA185'] },
  { ...blank('sample-m10', 'movie'), title: '마지막 열차', palette: ['#5A4752'] },
  { ...blank('sample-m11', 'movie'), title: '빛의 정원', palette: ['#D9C7A6'] },
  { ...blank('sample-m12', 'movie'), title: '파도 소리', palette: ['#528F99'] },
];

const SPINES: [string, string, number, number][] = [
  ['작은 기록', '#7891B6', 210, 280],
  ['겨울 정원', '#B88A78', 225, 320],
  ['밤의 문장들', '#3F4B5E', 188, 190],
  ['오래된 지도', '#C2A667', 232, 420],
  ['바람의 책', '#8BA185', 200, 240],
  ['푸른 방', '#528F99', 225, 260],
  ['빛의 시간', '#D9C7A6', 257, 380],
  ['고요한 섬', '#706893', 210, 210],
  ['느린 편지', '#AD6963', 190, 160],
  ['숲의 언어', '#5E6B4E', 225, 300],
  ['여름 노트', '#E2D4BE', 182, 220],
  ['먼 도시', '#8E7565', 240, 350],
  ['새벽 산책', '#A9B6C4', 200, 200],
  ['마지막 장', '#5A4752', 225, 270],
];

const SAMPLE_BOOKS: WorkListItem[] = SPINES.map(([title, color, heightMm, pageCount], i) => ({
  ...blank(`sample-b${i}`, 'book'),
  title,
  status: i === 2 ? 'in_progress' : 'done',
  spine: { heightMm, thicknessMm: null, pageCount, editionColor: color, overrideColor: null },
}));

/**
 * 미리보기 표본 — 내 서재 앞쪽 작품(영화는 포스터가 있는 것 먼저)을 쓰고, 모자라면 견본으로 채움.
 * 내 작품이 보이면 바꿨을 때 내 서재가 어떻게 보일지 바로 알 수 있음.
 */
export function previewSamples(items: readonly WorkListItem[]) {
  const movies = items
    .filter((i) => i.type === 'movie' && i.coverUrl)
    .slice(0, MOVIES)
    .concat(SAMPLE_MOVIES)
    .slice(0, MOVIES);
  const books = items
    .filter((i) => i.type === 'book')
    .slice(0, BOOKS)
    .concat(SAMPLE_BOOKS)
    .slice(0, BOOKS);
  return { movies, books };
}

export type PreviewSamples = ReturnType<typeof previewSamples>;
