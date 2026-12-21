import { useEffect, useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { TagOption } from '@/domain/tags';
import type { ListFilter, PersonOption } from '@/domain/workList';
import type { WebPressState } from '@/lib/responsive';
import { isDialogOpen } from '@/lib/webDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { FilterFields, useFilterDraft } from './FilterFields';

type Props = {
  visible: boolean;
  /** 열 때의 필터 — 모달 안에서는 사본을 고치다가 "결과 N개 보기"로 적용 */
  value: ListFilter;
  people: readonly PersonOption[];
  /** 내가 쓴 태그 — 없으면 태그 칸을 숨김 */
  tags?: readonly TagOption[];
  /** 이 조건이면 몇 개인지 — 조건을 바꿀 때마다 다시 셈 */
  countFor: (filter: ListFilter) => number;
  onApply: (filter: ListFilter) => void;
  onClose: () => void;
  /** 캘린더 아래 목록처럼 기간이 머리에서 정해지면 false */
  showPeriod?: boolean;
};

const WIDTH = 600;

/**
 * 16 필터 — 웹 가운데 모달 (W17 · W2 아래 목록). 본문은 iOS 시트와 같은 FilterFields.
 * 라우트가 아니라 화면 안 상태로 여는 모달이라 ModalFrame 대신 Modal(transparent) 위에 직접 그림. Esc 로 닫힘.
 */
export function FilterModal({ visible, onClose, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          accessibilityLabel="닫기"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        {visible ? <Body onClose={onClose} {...rest} /> : null}
      </View>
    </Modal>
  );
}

function Body({
  value,
  people,
  tags,
  countFor,
  onApply,
  onClose,
  showPeriod = true,
}: Omit<Props, 'visible'>) {
  const { colors, scheme } = useTheme();
  const state = useFilterDraft(value);
  const count = useMemo(() => countFor(state.draft), [countFor, state.draft]);

  // 입력 칸(react-native-web TextInput)이 keydown 전파를 막으므로 캡처 단계에서 받음
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isDialogOpen()) return;
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <View
      role="dialog"
      aria-modal
      aria-label="필터"
      style={[
        styles.card,
        { backgroundColor: colors.card },
        scheme === 'dark' ? { borderWidth: 1, borderColor: colors.border } : styles.shadow,
      ]}>
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          필터
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={state.reset}
          style={({ hovered }: WebPressState) => [
            styles.reset,
            { backgroundColor: hovered ? colors.surface : 'transparent' },
          ]}>
          <Text variant="bodyMedium" color="textSecondary">
            초기화
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={onClose}
          style={({ hovered }: WebPressState) => [
            styles.close,
            { backgroundColor: hovered ? colors.surface : 'transparent' },
          ]}>
          <SymbolView name="xmark" tintColor={colors.textSecondary} size={18} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <FilterFields state={state} people={people} tags={tags} showPeriod={showPeriod} />
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Button label="취소" variant="secondary" onPress={onClose} />
        <Button
          label={`결과 ${count.toLocaleString()}개 보기`}
          accessibilityLiveRegion="polite"
          onPress={() => onApply(state.draft)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    width: '100%',
    maxWidth: WIDTH,
    maxHeight: '100%',
    borderRadius: radius.sheet,
    overflow: 'hidden',
  },
  shadow: { boxShadow: '0 12px 40px rgba(0,0,0,0.18)' } as ViewStyle,
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xl,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  reset: {
    minHeight: hitSize - 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    justifyContent: 'center',
  },
  close: {
    width: hitSize - 8,
    height: hitSize - 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flexShrink: 1 },
  content: { padding: spacing.xl, gap: spacing.xl },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
