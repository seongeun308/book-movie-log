import { describe, expect, it } from 'vitest';

import { conflictingKeys, mergeEnv, parseEnv } from './env-run.mjs';

const projects = { dev: 'devref', prod: 'prodref' };
const local = {
  EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'k',
};
const dev = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://devref.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'k',
};

describe('parseEnv', () => {
  it('주석 · 빈 줄 · 따옴표 · export · 줄 끝 주석', () => {
    expect(
      parseEnv('# 주석\n\nA=1\nexport B="two words"\nC=\'x=y\'\nD=val # 설명\nbad line\nE='),
    ).toEqual({ A: '1', B: 'two words', C: 'x=y', D: 'val', E: '' });
  });
});

describe('mergeEnv', () => {
  it('공통 + 대상, 대상 값이 이김', () => {
    expect(mergeEnv('local', { G: 'g', X: '1' }, { ...local, X: '2' }, projects)).toEqual({
      G: 'g',
      ...local,
      X: '2',
    });
    expect(mergeEnv('dev', {}, dev, projects)).toEqual(dev);
  });

  it('공통 .env 에 Supabase 주소 · 키가 있으면 거부', () => {
    expect(() =>
      mergeEnv('dev', { EXPO_PUBLIC_SUPABASE_URL: 'https://prodref.supabase.co' }, dev, projects),
    ).toThrow(/공통/);
  });

  it('대상과 주소가 안 맞으면 거부', () => {
    expect(() => mergeEnv('local', {}, dev, projects)).toThrow();
    expect(() => mergeEnv('dev', {}, local, projects)).toThrow();
    expect(() =>
      mergeEnv(
        'dev',
        {},
        { ...dev, EXPO_PUBLIC_SUPABASE_URL: 'https://prodref.supabase.co' },
        projects,
      ),
    ).toThrow(/prod/);
    expect(() =>
      mergeEnv(
        'dev',
        {},
        { ...dev, EXPO_PUBLIC_SUPABASE_URL: 'https://other.supabase.co' },
        projects,
      ),
    ).toThrow();
  });

  it('주소 · 키가 없거나 대상 이름이 틀리면 거부', () => {
    expect(() =>
      mergeEnv('dev', {}, { EXPO_PUBLIC_SUPABASE_URL: dev.EXPO_PUBLIC_SUPABASE_URL }, projects),
    ).toThrow();
    expect(() => mergeEnv('prod', {}, dev, projects)).toThrow();
  });
});

describe('conflictingKeys — Expo 가 실행 중에 덮어쓰는 파일', () => {
  it('Supabase · 개발 로그인 키만 골라냄', () => {
    expect(
      conflictingKeys({
        '.env': { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'g' },
        '.env.local': {
          EXPO_PUBLIC_SUPABASE_URL: 'u',
          EXPO_PUBLIC_DEV_LOGIN_EMAIL: 'e',
          OTHER: 'x',
        },
      }),
    ).toEqual(['.env.local: EXPO_PUBLIC_SUPABASE_URL', '.env.local: EXPO_PUBLIC_DEV_LOGIN_EMAIL']);
    expect(conflictingKeys({})).toEqual([]);
  });
});
