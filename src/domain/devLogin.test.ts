import { describe, expect, it } from 'vitest';

import { devLoginCaption, LOCAL_SAMPLE_LOGIN, resolveDevLogin } from './devLogin';

describe('resolveDevLogin', () => {
  it('운영 빌드에선 값이 있어도 꺼짐', () => {
    expect(
      resolveDevLogin({ isDev: false, target: 'local', email: 'a@b.c', password: 'pw' }),
    ).toBeNull();
    expect(
      resolveDevLogin({ isDev: false, target: 'dev', email: 'a@b.c', password: 'pw' }),
    ).toBeNull();
  });

  it('로컬은 따로 정하지 않으면 시드 샘플 계정', () => {
    expect(resolveDevLogin({ isDev: true, target: 'local' })).toEqual({
      ...LOCAL_SAMPLE_LOGIN,
      target: 'local',
    });
  });

  it('원격 dev 는 이메일 · 비밀번호가 둘 다 있을 때만', () => {
    expect(resolveDevLogin({ isDev: true, target: 'dev' })).toBeNull();
    expect(
      resolveDevLogin({ isDev: true, target: 'dev', email: 'd@x.test', password: '' }),
    ).toBeNull();
    expect(resolveDevLogin({ isDev: true, target: 'dev', email: '  ', password: 'pw' })).toBeNull();
    expect(
      resolveDevLogin({ isDev: true, target: 'dev', email: ' d@x.test ', password: 'pw' }),
    ).toEqual({ email: 'd@x.test', password: 'pw', target: 'dev' });
  });

  it('prod · 모르는 곳에선 값이 있어도 꺼짐', () => {
    expect(
      resolveDevLogin({ isDev: true, target: 'prod', email: 'd@x.test', password: 'pw' }),
    ).toBeNull();
    expect(
      resolveDevLogin({ isDev: true, target: 'unknown', email: 'd@x.test', password: 'pw' }),
    ).toBeNull();
  });

  it('로컬에서도 값을 넣으면 그 계정으로', () => {
    expect(
      resolveDevLogin({ isDev: true, target: 'local', email: 'me@x.test', password: 'pw' }),
    ).toEqual({ email: 'me@x.test', password: 'pw', target: 'local' });
  });
});

describe('devLoginCaption', () => {
  it('어느 DB 로 들어가는지 표시', () => {
    expect(devLoginCaption({ target: 'local' })).toContain('로컬');
    expect(devLoginCaption({ target: 'dev' })).toContain('dev');
  });
});
