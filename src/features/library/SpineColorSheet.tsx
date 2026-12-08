import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { coverTarget } from '@/domain/cover';
import { spineColor, spineColorChoices, spineTextColor } from '@/domain/shelf';
import { isWeb } from '@/lib/responsive';
import { showSaveError } from '@/lib/saveError';
import { useSetSpineColor } from '@/queries/covers';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { SheetBody } from '../record/StatusSheet';
import { startSpinePhoto } from './spinePhoto';

export type SpineSheetParams = { workId: string };

const SWATCH = 44;

/**
 * 11 책 길게 누르기 → 책등 색 바꾸기 (W5 요약 카드에서도).
 * 표지 대표색 먼저, 이어서 흔한 책등 색. "원래 색"은 사용자 지정을 지움(판본·표지·장르 색으로).
 * 저장은 user_cover_overrides.spine_color (최신 회차 판본에, 판본이 없으면 작품에).
 * 아래 "책등 사진": 카메라 · 앨범 → 틀 맞추기(/spine-photo). 사진이 있으면 "사진 지우고 색으로".
 * 사진과 고른 색은 둘 중 하나 — 색을 고르면 사진은 지워짐 (domain/spinePhoto).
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

  const hasPhoto = !!item.spine?.photoUrl || !!item.spine?.photoCacheKey;
  const overridden = !hasPhoto && current.source === 'override';

  return (
    <SheetBody caption="책등 색 바꾸기" title={item.title}>
      <View style={styles.grid}>
        <Swatch
          color={original.color}
          label="원래 색"
          selected={!overridden && !hasPhoto}
          onPress={() => (overridden || hasPhoto ? choose(null) : router.back())}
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
      <View style={[styles.photo, { borderColor: colors.border }]}>
        <View style={styles.photoHead}>
          <SymbolView name="camera" tintColor={colors.textSecondary} size={18} />
          <Text variant="bodyMedium">책등 사진</Text>
        </View>
        <Text variant="caption" color="textSecondary">
          {hasPhoto
            ? '지금 책장에 찍은 책등 사진이 보여요. 위에서 색을 고르면 사진 대신 그 색으로 바뀌어요.'
            : '실제 책등을 찍어 책장에 그대로 꽂아요. 내 책장에만 보여요.'}
        </Text>
        <View style={styles.photoButtons}>
          {isWeb ? null : (
            <Button
              label={hasPhoto ? '다시 찍기' : '사진 찍기'}
              variant="secondary"
              onPress={() => void startSpinePhoto(item.workId, 'camera', { closeFirst: true })}
            />
          )}
          <Button
            label={isWeb ? '사진 고르기' : '앨범에서'}
            variant="secondary"
            onPress={() => void startSpinePhoto(item.workId, 'library', { closeFirst: true })}
          />
          {hasPhoto ? (
            <Button label="사진 지우고 색으로" variant="ghost" onPress={() => choose(null)} />
          ) : null}
        </View>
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
  photo: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  photoHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  photoButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
