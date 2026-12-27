import { useEffect } from 'react';

/**
 * 웹 대화상자 상태 — alert.web.ts 가 열고 WebDialogHost(웹)가 그림.
 * 한 번에 하나, 새로 열면 앞의 것을 바꿈.
 */
export type DialogButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: (value?: string) => void;
};

export type DialogEntry = {
  id: number;
  title: string;
  message?: string;
  buttons: DialogButton[];
  /** prompt 일 때 입력 칸 기본값 */
  input?: { defaultValue: string };
  /** 고르기 목록 (Android 액션 시트 대신) — 버튼을 세로 목록으로 */
  list?: boolean;
};

type Listener = (entry: DialogEntry | null) => void;

let current: DialogEntry | null = null;
let seq = 0;
let openMenus = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l(current);
}

export function subscribeDialog(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => listeners.delete(listener);
}

/** 대화상자나 펼친 메뉴가 떠 있으면 그 아래 모달의 Esc 닫기는 쉼 */
export function isDialogOpen(): boolean {
  return current !== null || openMenus > 0;
}

/** 펼친 메뉴(MenuButton.web)가 붙어 있는 동안 열림으로 셈 */
export function useMarkMenuOpen() {
  useEffect(() => {
    openMenus += 1;
    return () => {
      openMenus -= 1;
    };
  }, []);
}

export function closeDialog(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function showDialog(entry: Omit<DialogEntry, 'id'>) {
  current = { ...entry, id: ++seq };
  emit();
}
