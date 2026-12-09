#!/usr/bin/env node
// 원격 Supabase 명령을 dev · prod 중 하나에 명시적으로 — supabase/projects.json 의 ref 로 --remote=<ref> 를 붙임.
//   npm run sb:dev -- db push
//   npm run sb:dev -- functions deploy search --use-api
//   npm run sb:prod -- db push
// 비밀값은 명령줄에 쓰지 말고 --env-file 로 (npm 이 명령줄을 그대로 화면에 찍음).
// 링크된 프로젝트(supabase link)에 기대지 않아서, 어느 환경에 적용되는지 명령에 늘 드러남.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function loadProjects(path = join(root, 'supabase/projects.json')) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** 화면에 찍을 때 secrets set 의 NAME=값 은 값을 가림 */
export function maskArgs(cli) {
  const i = cli.indexOf('secrets');
  if (i === -1 || cli[i + 1] !== 'set') return cli;
  return cli.map((a, j) =>
    j > i + 1 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(a) ? `${a.split('=')[0]}=***` : a,
  );
}

/** [env, ...supabase 인자] → supabase CLI 인자. 잘못되면 Error */
export function buildArgs(env, args, projects) {
  if (env !== 'dev' && env !== 'prod') throw new Error('첫 인자는 dev 또는 prod 여야 해요.');
  const ref = projects[env];
  if (!ref) throw new Error(`supabase/projects.json 에 ${env} ref 가 없어요.`);
  if (!args.length) throw new Error('supabase 명령을 넣어 주세요. 예: db push');
  if (args.some((a) => a === '--remote' || a.startsWith('--remote=') || a === '--linked'))
    throw new Error('--remote · --linked 는 넣지 마세요. 환경은 dev · prod 로 고릅니다.');
  return ['supabase', ...args, `--remote=${ref}`];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [env, ...args] = process.argv.slice(2);
  let cli;
  try {
    cli = buildArgs(env, args, loadProjects());
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  console.log(`→ [${env.toUpperCase()}] npx ${maskArgs(cli).join(' ')}`);
  const r = spawnSync('npx', cli, { stdio: 'inherit', cwd: root });
  process.exit(r.status ?? 1);
}
