import { Text } from '@/components/Text';

/** 앱은 시트(formSheet)라 가운데 모달이 없음 — 웹 구현은 ModalDemo.web.tsx */
export function ModalDemo() {
  return (
    <Text variant="caption" color="textSecondary">
      가운데 모달은 웹에서만 — 앱은 시스템 시트
    </Text>
  );
}
