import { Pressable, StyleSheet, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { editionShortLabel } from '@/domain/detail';
import type { EditionDetail } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

export type EditionMode = 'same' | 'other';

/** 05-1 · W12 새 회차 판본 — "지난번과 같은 판본"(기본) / "다른 판본" */
export function EditionPicker({
  mode,
  onMode,
  others,
  otherId,
  onOther,
}: {
  mode: EditionMode;
  onMode: (m: EditionMode) => void;
  others: EditionDetail[];
  otherId: string | null;
  onOther: (id: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text variant="bodyMedium">판본</Text>
      <Segmented<EditionMode>
        options={[
          { value: 'same', label: '지난번과 같은 판본' },
          { value: 'other', label: '다른 판본' },
        ]}
        value={mode}
        onChange={onMode}
      />
      {mode === 'other' ? (
        others.length ? (
          <View accessibilityRole="radiogroup" style={styles.editions}>
            {others.map((e) => {
              const selected = e.id === otherId;
              return (
                <Pressable
                  key={e.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => onOther(e.id)}
                  style={[
                    styles.edition,
                    {
                      borderColor: selected ? colors.text : colors.border,
                      backgroundColor: colors.card,
                    },
                  ]}>
                  <Text variant="bodyMedium">{editionShortLabel(e)}</Text>
                  {e.isbn13 ? (
                    <Text variant="small" color="textSecondary">
                      ISBN {e.isbn13}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text variant="caption" color="textSecondary">
            저장된 다른 판본이 없어요. 검색에서 그 판본을 찾아 &quot;다른 판본으로 다시 읽기&quot;를
            골라 주세요.
          </Text>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  editions: { gap: spacing.sm },
  edition: {
    padding: spacing.md,
    borderRadius: radius.button,
    borderWidth: 1,
    gap: spacing.xxs,
  },
});
