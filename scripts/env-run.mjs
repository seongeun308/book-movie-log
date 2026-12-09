#!/usr/bin/env node
// 개발 빌드를 어느 Supabase 에 붙일지 명령으로 고름 — Expo 의 자동 .env 로딩은 끄고(EXPO_NO_DOTENV) 정한 파일만 읽음.
//   npm run start:local / ios:local / web:local  →  .env + .env.localdb  (로컬 Supabase)
//   npm run start:dev   / ios:dev   / web:dev    →  .env + .env.dev      (원격 dev 프로젝트)
// prod 값은 개발 PC 파일에 두지 않음 — EAS production environment 에만. 자세히는 supabase/ENVIRONMENTS.md
// 워크트리에 파일이 없으면 메인 체크아웃(git common dir 의 부모)에서 찾음.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const TARGET_FILES = { local: '.env.localdb', dev: '.env.dev' };

/** KEY=VALUE 줄 읽기 — 주석 · 빈 줄 무시, 바깥 따옴표 벗김, export 접두어 허용 */
export function parseEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '');
    out[m[1]] = v;
  }
  return out;
}

/**
 * 공통 + 대상 파일을 합치고 대상이 맞는지 확인. 잘못되면 Error (값은 메시지에 넣지 않음).
 * - 공통 .env 에 Supabase 주소 · 키가 있으면 거부 (대상 파일에만)
 * - local: 주소가 127.0.0.1 · localhost
 * - dev: 주소의 ref 가 projects.json 의 dev, prod ref 면 거부
 */
export function mergeEnv(target, common, specific, projects) {
  if (!(target in TARGET_FILES)) throw new Error('대상은 local 또는 dev 여야 해요.');
  for (const k of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'])
    if (common[k])
      throw new Error(`공통 .env 에서 ${k} 를 빼 주세요 — ${TARGET_FILES[target]} 에만 둡니다.`);
  const url = specific.EXPO_PUBLIC_SUPABASE_URL;
  if (!url || !specific.EXPO_PUBLIC_SUPABASE_ANON_KEY)
    throw new Error(`${TARGET_FILES[target]} 에 EXPO_PUBLIC_SUPABASE_URL · ANON_KEY 가 필요해요.`);
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    throw new Error(`${TARGET_FILES[target]} 의 EXPO_PUBLIC_SUPABASE_URL 이 주소 모양이 아니에요.`);
  }
  if (target === 'local' && host !== '127.0.0.1' && host !== 'localhost')
    throw new Error('.env.localdb 의 주소가 로컬(127.0.0.1)이 아니에요.');
  if (target === 'dev') {
    if (projects.prod && host === `${projects.prod}.supabase.co`)
      throw new Error('.env.dev 가 prod 프로젝트를 가리켜요. dev 주소로 바꿔 주세요.');
    if (!projects.dev || host !== `${projects.dev}.supabase.co`)
      throw new Error('.env.dev 의 주소가 supabase/projects.json 의 dev 프로젝트와 달라요.');
  }
  return { ...common, ...specific };
}

/** 워크트리면 메인 체크아웃 경로도 후보로 */
function searchDirs() {
  const dirs = [root];
  try {
    const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root })
      .toString()
      .trim();
    const main = dirname(resolve(root, common));
    if (main !== root) dirs.push(main);
  } catch {
    // git 없으면 현재 폴더만
  }
  return dirs;
}

function readFirst(name) {
  for (const d of searchDirs()) {
    const p = join(d, name);
    if (existsSync(p)) return { path: p, vars: parseEnv(readFileSync(p, 'utf8')) };
  }
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [target, ...cmd] = process.argv.slice(2);
  try {
    if (!cmd.length) throw new Error('실행할 명령을 넣어 주세요. 예: expo start');
    const file = TARGET_FILES[target];
    if (!file) throw new Error('대상은 local 또는 dev 여야 해요.');
    const specific = readFirst(file);
    if (!specific)
      throw new Error(`${file} 이 없어요. ${file}.example 을 복사해 값을 채워 주세요.`);
    const common = readFirst('.env')?.vars ?? {};
    const projects = JSON.parse(readFileSync(join(root, 'supabase/projects.json'), 'utf8'));
    const env = mergeEnv(target, common, specific.vars, projects);
    console.log(`→ [${target.toUpperCase()}] ${specific.path} · ${cmd.join(' ')}`);
    const r = spawnSync('npx', cmd, {
      stdio: 'inherit',
      cwd: root,
      env: { ...process.env, ...env, EXPO_NO_DOTENV: '1' },
    });
    process.exit(r.status ?? 1);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
