// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 판본 — PLANNING §4.1, §12 #12
 * 검색 결과 제목에서 판본 표시("10주년 리커버", "양장")를 떼어 내고,
 * 정규화 제목 + 저자로 "같은 작품" 묶기 키를 만든다 (자동 병합은 하지 않음, 추정용).
 */

/** 판본 표시로 볼 단어 — 괄호 안이나 " - " 뒤에 이 단어가 있으면 판본 라벨 */
const EDITION_KEYWORDS = [
  '리커버',
  '양장',
  '반양장',
  '무선',
  '특별판',
  '한정판',
  '기념판',
  '기념 에디션',
  '주년',
  '개정판',
  '개정증보판',
  '증보판',
  '완역판',
  '완역본',
  '보급판',
  '소장판',
  '합본',
  '큰글자',
  '큰 글자',
  '에디션',
  'edition',
  '일러스트',
  '무삭제',
  '커버',
  '스페셜',
  '초판',
  '오리지널',
];

const BRACKETS = /[([<{【〈《「『]([^()[\]<>{}【】〈〉《》「」『』]*)[)\]>}】〉》」』]/g;
const DASH_SUFFIX = /(?:\s*:\s+|\s+[-–—]\s+)([^-–—:]+)$/;

function isEditionMarker(text: string): boolean {
  const t = text.toLowerCase();
  return EDITION_KEYWORDS.some((k) => t.includes(k.toLowerCase()));
}

function squashSpaces(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * 제목을 표시용 제목과 판본 라벨로 나눔.
 * 판본이 아닌 괄호(부제·시리즈 번호)는 표시용 제목에 남긴다.
 *   "데미안 (100쇄 기념 리커버)" → { title: "데미안", editionLabel: "100쇄 기념 리커버" }
 *   "어린 왕자 [양장]"           → { title: "어린 왕자", editionLabel: "양장" }
 *   "코스모스 - 특별판"           → { title: "코스모스", editionLabel: "특별판" }
 */
export function splitEditionLabel(rawTitle: string): {
  title: string;
  editionLabel: string | null;
} {
  const labels: string[] = [];
  let title = rawTitle.replace(BRACKETS, (whole, inner: string) => {
    if (isEditionMarker(inner)) {
      labels.push(squashSpaces(inner));
      return ' ';
    }
    return whole;
  });

  const dash = DASH_SUFFIX.exec(title);
  if (dash && isEditionMarker(dash[1])) {
    labels.push(squashSpaces(dash[1]));
    title = title.slice(0, dash.index);
  }

  return { title: squashSpaces(title), editionLabel: labels.length ? labels.join(' · ') : null };
}

/**
 * 묶기용 정규화 제목: 판본 표시를 떼고, 남은 괄호·문장부호·공백을 모두 지우고 소문자로.
 * 부제 괄호까지 지우는 건 의도적 — 출판사마다 부제 표기가 달라서 묶기에는 방해가 됨.
 */
export function normalizeTitle(rawTitle: string): string {
  const { title } = splitEditionLabel(rawTitle);
  return title
    .replace(BRACKETS, ' ')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

/** 저자 정규화: "헤르만 헤세 (지은이)" / "Hesse, Hermann" 같은 꼬리표·공백 제거 */
export function normalizeAuthor(raw: string): string {
  return raw
    .replace(BRACKETS, ' ')
    .replace(/\s*(지은이|지음|저|글|옮긴이|역|엮음|편)\s*$/u, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

/** Work.normalized_key — 정규화 제목 + 첫 번째 저자 */
export function workGroupKey(title: string, authors: readonly string[]): string {
  const author = authors.length ? normalizeAuthor(authors[0]) : '';
  return `${normalizeTitle(title)}|${author}`;
}

/** 판본을 붙일 대상 작품 (works 행에서 필요한 것만) */
export type AttachTarget = {
  type: string;
  createdBy: string | null;
  normalizedKey: string | null;
};

/**
 * "다른 판본으로 다시 읽기" — 새 판본을 이 작품에 붙여도 되는지 (SCREENS 03).
 * 판본은 ISBN 으로 모든 사용자가 같이 쓰는 공유 캐시라, 한 사용자가 엉뚱한 작품에 붙이면
 * 그 ISBN 을 고르는 모든 사용자가 그 작품으로 가게 됨 → 서버(import-work)가 확인.
 * - 책이고, 공유 작품(직접 등록 작품이 아님 — 다른 사용자에게는 안 보임)이고,
 * - 새 판본의 묶기 키(제목 + 첫 저자)가 작품의 normalized_key 와 같을 때만.
 *   검색(search)이 "다른 판본 기록 있음"을 고르는 기준과 같음.
 */
export function canAttachEdition(work: AttachTarget, editionGroupKey: string): boolean {
  return work.type === 'book' && work.createdBy === null && work.normalizedKey === editionGroupKey;
}

/** ISBN10 → ISBN13 (검색 결과 합치기용). 형식이 안 맞으면 null */
export function toIsbn13(raw: string): string | null {
  const s = raw.replace(/[^0-9Xx]/g, '').toUpperCase();
  if (/^97[89]\d{10}$/.test(s)) return isValidIsbn13(s) ? s : null;
  if (!/^\d{9}[\dX]$/.test(s)) return null;
  const core = `978${s.slice(0, 9)}`;
  return core + isbn13CheckDigit(core);
}

function isbn13CheckDigit(first12: string): string {
  const sum = [...first12].reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3), 0);
  return String((10 - (sum % 10)) % 10);
}

export function isValidIsbn13(s: string): boolean {
  return /^\d{13}$/.test(s) && isbn13CheckDigit(s.slice(0, 12)) === s[12];
}

/**
 * 카카오 isbn 필드는 "ISBN10 ISBN13" 처럼 공백으로 둘 다 오는 경우가 있음 → 13자리 하나로.
 */
export function pickIsbn13(field: string | null | undefined): string | null {
  if (!field) return null;
  const parts = field.split(/\s+/).filter(Boolean);
  for (const p of parts) if (p.replace(/\D/g, '').length === 13) return toIsbn13(p);
  for (const p of parts) {
    const v = toIsbn13(p);
    if (v) return v;
  }
  return null;
}

/**
 * 검색어가 ISBN 이면 ISBN13 (바코드 스캔 · 직접 입력 "978-89-…"). 아니면 null.
 * 검색(search)이 카카오를 ISBN 대상으로 찾을 때 씀
 */
export function isbnQuery(query: string): string | null {
  const s = query.trim();
  if (!/^[\d\-\sXx]+$/.test(s)) return null;
  const digits = s.replace(/[\s-]/g, '');
  if (digits.length !== 10 && digits.length !== 13) return null;
  return toIsbn13(digits);
}
