import { describe, expect, it } from 'vitest';

import { addTag, collectTags, normalizeTag, removeTag, suggestTags, TAGS_PER_RECORD } from './tags';

describe('normalizeTag', () => {
  it('# · 공백 정리', () => {
    expect(normalizeTag('  #인생책 ')).toEqual({ ok: true, value: '인생책' });
    expect(normalizeTag('##2026   영화제')).toEqual({ ok: true, value: '2026 영화제' });
  });
  it('비거나 20자 넘으면 오류', () => {
    expect(normalizeTag(' # ').ok).toBe(false);
    expect(normalizeTag('가'.repeat(20)).ok).toBe(true);
    expect(normalizeTag('가'.repeat(21)).ok).toBe(false);
  });
});

describe('addTag · removeTag', () => {
  it('같은 태그(대소문자 무시)는 한 번만', () => {
    expect(addTag(['SF'], 'sf')).toEqual({ ok: true, tags: ['SF'] });
    expect(addTag(['SF'], '#인생책')).toEqual({ ok: true, tags: ['SF', '인생책'] });
  });
  it(`${TAGS_PER_RECORD}개까지`, () => {
    const full = Array.from({ length: TAGS_PER_RECORD }, (_, i) => `t${i}`);
    expect(addTag(full, '새 태그').ok).toBe(false);
    // 이미 있는 태그는 꽉 차도 그대로 성공
    expect(addTag(full, 't1')).toEqual({ ok: true, tags: full });
  });
  it('지우기', () => {
    expect(removeTag(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('collectTags · suggestTags', () => {
  const options = collectTags([['인생책', 'SF'], ['SF'], ['2026 영화제', 'SF'], []]);
  it('많이 쓴 순, 같으면 가나다순', () => {
    expect(options).toEqual([
      { tag: 'SF', count: 3 },
      { tag: '2026 영화제', count: 1 },
      { tag: '인생책', count: 1 },
    ]);
  });
  it('붙인 건 빼고, 입력 글자가 든 것만 (공백 무시)', () => {
    expect(suggestTags(options, '', ['sf']).map((o) => o.tag)).toEqual(['2026 영화제', '인생책']);
    expect(suggestTags(options, '#영화 제', []).map((o) => o.tag)).toEqual(['2026 영화제']);
    expect(suggestTags(options, '', [], 1)).toHaveLength(1);
  });
});
