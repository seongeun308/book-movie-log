import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { closeModal } from '@/components/ModalFrame';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { coverTarget } from '@/domain/cover';
import { spineColor, spineColorChoices, spineTextColor } from '@/domain/shelf';
import { showSaveError } from '@/lib/saveError';
import { useSetSpineColor } from '@/queries/covers';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { SheetBody } from '../record/StatusSheet';

export type SpineSheetParams = { workId: string };

const SWATCH = 44;

/**
 * 11 책 길게 누르기 → 책등 색 바꾸기 (W5 요약 카드에서도).
 * 표지 대표색 먼저, 이어서 흔한 책등 색. "원래 색"은 사용자 지정을 지움(판본·표지·장르 색으로).
 * 저장은 user_cover_overrides.spine_color (최신 회차 판본에, 판본이 없으면 작품에).
 * 책등 사진(실제 책등으로 바꾸기)은 P2 — 준비 중.
 */
export function SpineColorSheet() {
  const { workId } = useLocalSearchParams<SpineSheetParams>();
  const { colors } = useTheme();
  const list = useWorkList();
  const item = list.data?.find((i) => i.workId === workId);
  const save = useSetSpineColor(workId);

  const current = item ? spineColor(item) : null;
  const original = item
    ? spineColor({ ...item, spine: item.spine ? { ...item.spine, overrideColor: null } : null })
    : null;
  const originalColor = original?.color;
  // 원래 색과 같은 칸은 빼고 (표지 첫 색이 곧 원래 색인 경우가 많음)
  const choices = useMemo(
    () => spineColorChoices(item?.palette ?? null).filter((c) => c !== originalColor),
    [item?.palette, originalColor],
  );

  const choose = (color: string | null) => {
    if (!item) return;
    save.mutate(
      { target: coverTarget('book', item.workId, item.editionId), color },
      {
        onError: (e) => showSaveError(e, { retry: () => choose(color), what: '책등 색을 바꾸지' }),
      },
    );
    // 책장에는 바로 칠해 두고(낙관적) 시트는 닫음
    closeModal();
  };

  if (!item || !current || !original) {
    return (
      <SheetBody caption="책등 색 바꾸기" title="">
        {list.isPending ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : (
          <Text color="textSecondary">책을 찾지 못했어요.</Text>
        )}
      </SheetBody>
    );
  }

  const overridden = current.source === 'override';

  return (
    <SheetBody caption="책등 색 바꾸기" title={item.title}>
      <View style={styles.grid}>
        <Swatch
          color={original.color}
          label="원래 색"
          selected={!overridden}
          onPress={() => (overridden ? choose(null) : router.back())}
        />
        {choices.map((c) => (
          <Swatch
            key={c}
            color={c}
            label={c}
            selected={overridden && current.color === c}
            onPress={() => choose(c)}
          />
        ))}
      </View>
      <Text variant="caption" color="textSecondary">
        표지에서 뽑은 색이 앞에 있어요. 고른 색은 내 책장에만 보여요.
      </Text>
      <View style={[styles.soon, { borderColor: colors.border }]}>
        <SymbolView name="camera" tintColor={colors.textDisabled} size={18} />
        <Text color="textDisabled">책등 사진 찍기 · 준비 중</Text>
      </View>
    </SheetBody>
  );
}

function Swatch({
  color,
  label,
  selected,
  onPress,
}: {
  color: string;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const isOriginal = label === '원래 색';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isOriginal ? '원래 색' : `색 ${label}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.7 : 1 }]}>
      <View
        style={[
          styles.swatch,
          {
            backgroundColor: color,
            borderColor: selected ? colors.text : colors.border,
            borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
          },
        ]}>
        {selected ? (
          <SymbolView name="checkmark" tintColor={spineTextColor(color)} size={16} />
        ) : null}
      </View>
      {isOriginal ? (
        <Text variant="small" color="textSecondary">
          원래 색
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { alignItems: 'center', gap: spacing.xs, minWidth: SWATCH },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
