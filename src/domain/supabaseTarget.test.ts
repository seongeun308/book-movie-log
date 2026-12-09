import { describe, expect, it } from 'vitest';

import { devTargetWarning, supabaseTarget } from './supabaseTarget';

const projects = { dev: 'devref123', prod: 'prodref456' };

describe('supabaseTarget', () => {
  it('로컬 스택', () => {
    expect(supabaseTarget('http://127.0.0.1:54321', projects)).toBe('local');
    expect(supabaseTarget('http://localhost:54321', projects)).toBe('local');
  });

  it('원격 dev · prod 는 projects.json 의 ref 로', () => {
    expect(supabaseTarget('https://devref123.supabase.co', projects)).toBe('dev');
    expect(supabaseTarget('https://PRODREF456.supabase.co/', projects)).toBe('prod');
  });

  it('모르는 주소 · 빈 값 · 잘못된 값', () => {
    expect(supabaseTarget('https://other.supabase.co', projects)).toBe('unknown');
    expect(supabaseTarget('https://prodref456.example.com', projects)).toBe('unknown');
    expect(supabaseTarget(undefined, projects)).toBe('unknown');
    expect(supabaseTarget('not a url', projects)).toBe('unknown');
  });

  it('dev ref 를 아직 안 정했으면 dev 로 보지 않음', () => {
    expect(supabaseTarget('https://devref123.supabase.co', { dev: null, prod: 'prodref456' })).toBe(
      'unknown',
    );
  });
});

describe('devTargetWarning', () => {
  it('개발 빌드가 prod · 모르는 곳에 붙으면 경고', () => {
    expect(devTargetWarning(true, 'prod')).toContain('운영');
    expect(devTargetWarning(true, 'unknown')).not.toBeNull();
  });

  it('local · dev 이거나 운영 빌드면 경고 없음', () => {
    expect(devTargetWarning(true, 'local')).toBeNull();
    expect(devTargetWarning(true, 'dev')).toBeNull();
    expect(devTargetWarning(false, 'prod')).toBeNull();
  });
});
