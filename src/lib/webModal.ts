import { useEffect, useSyncExternalStore } from 'react';

/**
 * 웹 가운데 모달(ModalFrame)이 떠 있는지 — 상단 메뉴(WebTopBar)는 검색 미리보기 때문에 페이지보다 위층이라,
 * 모달이 열린 동안은 뒤로 물러나야 모달 위쪽(제목 · 닫기)이 가려지지 않음.
 */
let count = 0;
const listeners = new Set<() => void>();

function change(by: 1 | -1) {
  count += by;
  listeners.forEach((l) => l());
}

/** 모달이 붙어 있는 동안 열림으로 셈 (모달 위 모달도) */
export function useMarkModalOpen() {
  useEffect(() => {
    change(1);
    return () => change(-1);
  }, []);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const isOpen = () => count > 0;

export const useModalOpen = () => useSyncExternalStore(subscribe, isOpen, () => false);
