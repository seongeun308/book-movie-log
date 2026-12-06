/**
 * 27 저장 실패 알림 — 오류 종류에 따라 문구와 "다시 시도" 버튼을 정함.
 * 오류 코드는 repositories/errors.ts ApiErrorCode 와 같은 값 (domain 은 의존하지 않게 문자열로 받음).
 */
export type SaveErrorView = {
  title: string;
  message: string;
  /** 같은 요청을 다시 보내면 성공할 수 있나 — 입력이 잘못된 경우는 다시 시도해도 같음 */
  retryable: boolean;
};

const NOT_RETRYABLE = new Set(['bad_request', 'not_found']);

/** 오프라인으로 보이는 메시지 (fetch 실패) — supabase-js 는 TypeError 'Network request failed' 를 그대로 던짐 */
const NETWORK_PATTERN = /network request failed|failed to fetch|network|인터넷 연결/i;

export function describeSaveError(
  error: { code?: unknown; message?: unknown } | null | undefined,
  what = '저장',
): SaveErrorView {
  const code = typeof error?.code === 'string' ? error.code : null;
  const raw = typeof error?.message === 'string' ? error.message : '';
  const title = `${what}하지 못했어요`;
  if (code === 'network' || NETWORK_PATTERN.test(raw)) {
    return { title, message: '인터넷 연결을 확인하고 다시 시도해 주세요.', retryable: true };
  }
  if (code && NOT_RETRYABLE.has(code)) {
    return { title, message: raw || '입력한 내용을 확인해 주세요.', retryable: false };
  }
  return { title, message: raw || '잠시 후 다시 시도해 주세요.', retryable: true };
}
