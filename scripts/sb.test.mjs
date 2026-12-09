import { describe, expect, it } from 'vitest';

import { buildArgs, loadProjects } from './sb.mjs';

const projects = { dev: 'devref', prod: 'prodref' };

describe('sb — 원격 Supabase 명령에 환경 붙이기', () => {
  it('dev · prod ref 를 --remote 로', () => {
    expect(buildArgs('dev', ['db', 'push'], projects)).toEqual([
      'supabase',
      'db',
      'push',
      '--remote=devref',
    ]);
    expect(buildArgs('prod', ['functions', 'deploy', 'search', '--use-api'], projects)).toEqual([
      'supabase',
      'functions',
      'deploy',
      'search',
      '--use-api',
      '--remote=prodref',
    ]);
  });

  it('환경 이름 · ref · 명령이 없거나 --remote 를 직접 넣으면 거부', () => {
    expect(() => buildArgs('staging', ['db', 'push'], projects)).toThrow();
    expect(() => buildArgs('dev', ['db', 'push'], { dev: null, prod: 'p' })).toThrow();
    expect(() => buildArgs('dev', [], projects)).toThrow();
    expect(() => buildArgs('dev', ['db', 'push', '--remote=x'], projects)).toThrow();
    expect(() => buildArgs('prod', ['db', 'push', '--linked'], projects)).toThrow();
  });

  it('projects.json 에 prod ref 가 있음', () => {
    expect(loadProjects().prod).toMatch(/^[a-z0-9]{20}$/);
  });
});
