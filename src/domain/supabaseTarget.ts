/**
 * 앱이 붙은 Supabase 가 어느 환경인지 — 주소(EXPO_PUBLIC_SUPABASE_URL)와 supabase/projects.json 의 ref 로 판단.
 *
 * - local: 로컬 스택(npx supabase start) — 127.0.0.1 · localhost
 * - dev: 원격 개발 프로젝트 — 개발 빌드 · EAS preview 가 붙는 곳, 테스트 데이터
 * - prod: 원격 운영 프로젝트 — EAS production 만. 개발 빌드가 여기 붙으면 경고
 * - unknown: 그 밖 (projects.json 에 없는 프로젝트 등)
 */

export type SupabaseTarget = 'local' | 'dev' | 'prod' | 'unknown';

export type SupabaseProjects = { dev: string | null; prod: string | null };

export function supabaseTarget(
  url: string | null | undefined,
  projects: SupabaseProjects,
): SupabaseTarget {
  if (!url) return 'unknown';
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'unknown';
  }
  if (host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]')
    return 'local';
  const ref = host.endsWith('.supabase.co') ? host.slice(0, -'.supabase.co'.length) : null;
  if (ref && projects.prod && ref === projects.prod.toLowerCase()) return 'prod';
  if (ref && projects.dev && ref === projects.dev.toLowerCase()) return 'dev';
  return 'unknown';
}

/** 개발 빌드가 운영에 붙었을 때 보여 줄 경고 — 아니면 null */
export function devTargetWarning(isDev: boolean, target: SupabaseTarget): string | null {
  if (!isDev) return null;
  if (target === 'prod')
    return '개발 빌드가 운영(prod) Supabase 에 붙어 있어요. npm run start:dev 또는 start:local 로 띄워 주세요.';
  if (target === 'unknown')
    return 'supabase/projects.json 에 없는 Supabase 주소예요. dev 프로젝트 ref 를 확인해 주세요.';
  return null;
}
