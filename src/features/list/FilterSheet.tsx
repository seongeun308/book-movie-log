import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import type { TagOption } from '@/domain/tags';
import type { ListFilter, PersonOption } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { FilterFields, useFilterDraft } from './FilterFields';

type Props = {
  visible: boolean;
  /** 열 때의 필터 — 시트 안에서는 사본을 고치다가 "결과 N개 보기"로 적용 */
  value: ListFilter;
  /** 내 기록에 나오는 감독·작가·출판사 (domain collectPeople) */
  people: readonly PersonOption[];
  /** 내가 쓴 태그 (domain/tags collectTags) — 없으면 태그 칸을 숨김 */
  tags?: readonly TagOption[];
  /** 이 조건이면 몇 개인지 — 조건을 바꿀 때마다 다시 셈 */
  countFor: (filter: ListFilter) => number;
  onApply: (filter: ListFilter) => void;
  onClose: () => void;
};

/**
 * 16 필터 시트 (리스트·서재 공용) — iOS 페이지 시트.
 * 장르 · 감독/작가/출판사 · 평점 범위 · 기간 · 리뷰/문장/여러 번, 상단 초기화, 하단 "결과 N개 보기".
 */
export function FilterSheet({ visible, value, people, tags, countFor, onApply, onClose }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      {/* 열 때마다 사본을 새로 만듦 */}
      {visible ? (
        <SheetBody
          initial={value}
          people={people}
          tags={tags}
          countFor={countFor}
          onApply={onApply}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function SheetBody({
  initial,
  people,
  tags,
  countFor,
  onApply,
  onClose,
}: Omit<Props, 'visible' | 'value'> & { initial: ListFilter }) {
  const { colors } = useTheme();
  const state = useFilterDraft(initial);
  const { draft } = state;
  const count = useMemo(() => countFor(draft), [countFor, draft]);

  return (
    <SafeAreaView edges={['bottom']} style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <HeaderButton label="닫기" onPress={onClose} />
        <Text variant="heading" accessibilityRole="header">
          필터
        </Text>
        <HeaderButton label="초기화" onPress={state.reset} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <FilterFields state={state} people={people} tags={tags} />
      </ScrollView>

      <View style={[styles.footer, { borderColor: colors.border }]}>
        <Button
          label={`결과 ${count.toLocaleString()}개 보기`}
          accessibilityLiveRegion="polite"
          fullWidth
          onPress={() => onApply(draft)}
        />
      </View>
    </SafeAreaView>
  );
}

function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.headerButton}>
      <Text variant="body">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: { minWidth: 56, minHeight: 44, justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
