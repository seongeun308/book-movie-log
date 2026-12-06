import type { ComponentType } from 'react';

/**
 * 시트 → 웹 가운데 모달 (SCREENS §5, W11·W12).
 * iOS·Android 는 formSheet 그대로라 아무것도 감싸지 않음 — 웹 구현은 ModalFrame.web.tsx.
 */
export function withModalFrame<P extends object>(
  Component: ComponentType<P>,
  _options?: { width?: number; label?: string },
): ComponentType<P> {
  return Component;
}
