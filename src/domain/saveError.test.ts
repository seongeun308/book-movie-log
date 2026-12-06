import { describe, expect, it } from 'vitest';

import { describeSaveError } from './saveError';

describe('describeSaveError', () => {
  it('오프라인이면 연결 안내 + 다시 시도', () => {
    expect(describeSaveError({ message: 'Network request failed' })).toEqual({
      title: '저장하지 못했어요',
      message: '인터넷 연결을 확인하고 다시 시도해 주세요.',
      retryable: true,
    });
    expect(describeSaveError({ code: 'network', message: '' }).retryable).toBe(true);
  });

  it('입력 오류·없는 대상은 다시 시도 버튼 없음', () => {
    const v = describeSaveError({ code: 'bad_request', message: '리뷰는 완료한 회차에만 써요.' });
    expect(v.retryable).toBe(false);
    expect(v.message).toBe('리뷰는 완료한 회차에만 써요.');
    expect(describeSaveError({ code: 'not_found', message: '' }).retryable).toBe(false);
  });

  it('그 밖의 오류는 메시지 그대로 + 다시 시도', () => {
    expect(describeSaveError({ code: 'internal', message: '설정을 저장하지 못했어요.' })).toEqual({
      title: '저장하지 못했어요',
      message: '설정을 저장하지 못했어요.',
      retryable: true,
    });
    expect(describeSaveError(null).message).toBe('잠시 후 다시 시도해 주세요.');
  });

  it('동작 이름을 바꿀 수 있음', () => {
    expect(describeSaveError(null, '삭제').title).toBe('삭제하지 못했어요');
  });
});
