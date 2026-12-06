import { describeSaveError, type SaveErrorView } from '@/domain/saveError';

/**
 * 27 저장 실패 알림 — 화면 어디서든 부르면 앱 위에 빨간 알림을 띄움 (SaveErrorToast).
 * 시트가 이미 닫힌 뒤(낙관적 저장) 실패해도 보이도록 화면 밖 전역 상태로 둠.
 */
export type SaveErrorEntry = SaveErrorView & { id: number; retry?: () => void };

type Listener = (entry: SaveErrorEntry | null) => void;

let current: SaveErrorEntry | null = null;
let seq = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l(current);
}

type Options = {
  /** "다시 시도" 버튼 — 다시 시도해도 같은 오류인 경우(입력 오류 등)는 버튼 없음 */
  retry?: () => void;
  /** 제목의 동작 이름 (기본 "저장" → "저장하지 못했어요") */
  what?: string;
  /** 메시지 아래 덧붙일 말 — "작성한 내용은 임시 저장돼 있어요" 등 */
  note?: string;
};

/** 실패를 알림 — 앞의 알림은 새 알림으로 바뀜 */
export function showSaveError(error: unknown, { retry, what, note }: Options = {}) {
  const view = describeSaveError(error as { code?: unknown; message?: unknown }, what);
  current = {
    ...view,
    message: note ? `${view.message}\n${note}` : view.message,
    id: ++seq,
    retry: view.retryable ? retry : undefined,
  };
  emit();
}

export function dismissSaveError(id?: number) {
  if (id !== undefined && current?.id !== id) return;
  current = null;
  emit();
}

export function subscribeSaveError(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => listeners.delete(listener);
}
