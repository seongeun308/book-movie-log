import { describe, expect, it } from 'vitest';

import { linkedProviders, needsAppleReauth, unlinkNotes } from './accountDeletion';

describe('linkedProviders', () => {
  it('identities 의 provider (중복 없이)', () => {
    expect(
      linkedProviders([{ provider: 'apple' }, { provider: 'kakao' }, { provider: 'apple' }]),
    ).toEqual(['apple', 'kakao']);
  });

  it('identities 가 없으면 app_metadata.provider', () => {
    expect(linkedProviders(undefined, 'google')).toEqual(['google']);
    expect(linkedProviders([], null)).toEqual([]);
  });
});

describe('needsAppleReauth', () => {
  it('Apple 계정이고 재인증을 띄울 수 있을 때만 (iOS)', () => {
    expect(needsAppleReauth(['apple'], true)).toBe(true);
    expect(needsAppleReauth(['apple'], false)).toBe(false);
    expect(needsAppleReauth(['kakao', 'google'], true)).toBe(false);
  });
});

describe('unlinkNotes', () => {
  it('Apple: iOS 는 재인증 안내, 그 밖에는 직접 끊는 방법', () => {
    expect(unlinkNotes(['apple'], true)[0]).toMatch(/한 번 더 확인/);
    expect(unlinkNotes(['apple'], false)[0]).toMatch(/직접 끊을 수/);
  });

  it('카카오는 연결 끊기 안내 · Google 은 없음', () => {
    expect(unlinkNotes(['kakao'], false)).toEqual(['카카오 계정과 이 앱의 연결도 끊어요.']);
    expect(unlinkNotes(['google'], true)).toEqual([]);
  });
});
