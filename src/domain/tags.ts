/**
 * 태그 (records.tags) — PLANNING §4.14 "태그 / 컬렉션" ("2026 영화제", "인생책").
 * 회차마다 붙이고, 리스트 필터는 작품의 살아 있는 회차 태그를 모두 합쳐서 봄.
 * 한도는 DB check(records_tags_check: 개수)와 같아야 함.
 */
import { matchesQuery } from './review';

export const TAG_MAX_LENGTH = 20;
export const TAGS_PER_RECORD = 10;

/** 앞의 # · 앞뒤 공백을 떼고, 공백 여러 개는 하나로. 비거나 길면 오류 */
export function normalizeTag(
  input: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const v = input.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ');
  if (!v) return { ok: false, error: '태그를 입력해 주세요.' };
  if ([...v].length > TAG_MAX_LENGTH) {
    return { ok: false, error: `태그는 ${TAG_MAX_LENGTH}자까지 쓸 수 있어요.` };
  }
  return { ok: true, value: v };
}

const sameTag = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** 태그 붙이기 — 같은 태그(대소문자 무시)는 한 번만, 최대 TAGS_PER_RECORD 개 */
export function addTag(
  tags: readonly string[],
  input: string,
): { ok: true; tags: string[] } | { ok: false; error: string } {
  const n = normalizeTag(input);
  if (!n.ok) return n;
  if (tags.some((t) => sameTag(t, n.value))) return { ok: true, tags: [...tags] };
  if (tags.length >= TAGS_PER_RECORD) {
    return { ok: false, error: `태그는 ${TAGS_PER_RECORD}개까지 붙일 수 있어요.` };
  }
  return { ok: true, tags: [...tags, n.value] };
}

export function removeTag(tags: readonly string[], tag: string): string[] {
  return tags.filter((t) => t !== tag);
}

export type TagOption = { tag: string; count: number };

/** 내 태그 전부 — 많이 쓴 순, 같으면 가나다순. 입력은 회차별 태그 목록 */
export function collectTags(tagLists: readonly (readonly string[])[]): TagOption[] {
  const map = new Map<string, TagOption>();
  for (const list of tagLists) {
    for (const tag of list) {
      const cur = map.get(tag);
      if (cur) cur.count += 1;
      else map.set(tag, { tag, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ko'));
}

/** 추천 — 이미 붙인 것은 빼고, 입력이 있으면 그 글자가 든 것만 (공백·대소문자 무시, matchesQuery) */
export function suggestTags(
  options: readonly TagOption[],
  query: string,
  exclude: readonly string[],
  limit = 8,
): TagOption[] {
  const q = query.trim().replace(/^#+/, '').trim();
  return options
    .filter((o) => !exclude.some((e) => sameTag(e, o.tag)))
    .filter((o) => !q || matchesQuery([o.tag], q))
    .slice(0, limit);
}

/** "#인생책" */
export const tagLabel = (tag: string) => `#${tag}`;
