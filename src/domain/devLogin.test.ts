import { describe, expect, it } from 'vitest';

import { devLoginCaption, LOCAL_SAMPLE_LOGIN, resolveDevLogin } from './devLogin';

describe('resolveDevLogin', () => {
  it('운영 빌드에선 값이 있어도 꺼짐', () => {
    expect(
      resolveDevLogin({ isDev: false, isLocalSupabase: true, email: 'a@b.c', password: 'pw' }),
    ).toBeNull();
    expect(resolveDevLogin({ isDev: false, isLocalSupabase: false })).toBeNull();
  });

  it('로컬 Supabase 는 따로 정하지 않으면 시드 샘플 계정', () => {
    expect(resolveDevLogin({ isDev: true, isLocalSupabase: true })).toEqual({
      ...LOCAL_SAMPLE_LOGIN,
      target: 'local',
    });
  });

  it('원격 Supabase 는 이메일 · 비밀번호가 둘 다 있을 때만', () => {
    expect(resolveDevLogin({ isDev: true, isLocalSupabase: false })).toBeNull();
    expect(
      resolveDevLogin({ isDev: true, isLocalSupabase: false, email: 'dev@x.test', password: '' }),
    ).toBeNull();
    expect(
      resolveDevLogin({ isDev: true, isLocalSupabase: false, email: '  ', password: 'pw' }),
    ).toBeNull();
    expect(
      resolveDevLogin({
        isDev: true,
        isLocalSupabase: false,
        email: ' dev@x.test ',
        password: 'pw',
      }),
    ).toEqual({ email: 'dev@x.test', password: 'pw', target: 'remote' });
  });

  it('로컬에서도 값을 넣으면 그 계정으로', () => {
    expect(
      resolveDevLogin({ isDev: true, isLocalSupabase: true, email: 'me@x.test', password: 'pw' }),
    ).toEqual({ email: 'me@x.test', password: 'pw', target: 'local' });
  });
});

describe('devLoginCaption', () => {
  it('어느 DB 로 들어가는지 표시', () => {
    expect(devLoginCaption({ target: 'local' })).toContain('로컬');
    expect(devLoginCaption({ target: 'remote' })).toContain('원격');
  });
});
