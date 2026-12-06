import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SymbolView, type SFSymbol } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

/** 묶음 제목 + 카드 — 행 사이에 구분선 (17 MY 메뉴 · 18 설정) */
export function SettingsSection({ title, children }: { title?: string; children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="caption" color="textSecondary" style={styles.sectionTitle}>
          {title}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  label: string;
  description?: string;
  icon?: SFSymbol;
  /** 오른쪽 — 스위치·값 등. 주지 않고 onPress 만 있으면 ›, null 이면 아무것도 없음 */
  trailing?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  /** 아직 없는 기능 — 흐리게 + "준비 중" */
  comingSoon?: boolean;
  accessibilityHint?: string;
};

export function SettingsRow({
  label,
  description,
  icon,
  trailing,
  onPress,
  destructive,
  comingSoon,
  accessibilityHint,
}: RowProps) {
  const { colors } = useTheme();
  const labelColor = destructive ? 'danger' : comingSoon ? 'textSecondary' : 'text';
  const content = (
    <>
      {icon ? (
        <SymbolView
          name={icon}
          tintColor={comingSoon ? colors.textSecondary : colors.text}
          size={18}
        />
      ) : null}
      <View style={styles.texts}>
        <Text color={labelColor}>{label}</Text>
        {description ? (
          <Text variant="caption" color="textSecondary">
            {description}
          </Text>
        ) : null}
      </View>
      {comingSoon ? (
        <Text variant="caption" color="textSecondary">
          준비 중
        </Text>
      ) : trailing !== undefined ? (
        trailing
      ) : onPress ? (
        <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
      ) : null}
    </>
  );
  if (!onPress || comingSoon) {
    return (
      <View
        accessible={comingSoon}
        accessibilityLabel={comingSoon ? `${label}, 준비 중` : undefined}
        style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
      {content}
    </Pressable>
  );
}

/** 행 아래에 붙는 선택 컨트롤(Segmented 등) */
export function SettingsBlock({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.block}>
      <View style={styles.texts}>
        <Text>{label}</Text>
        {description ? (
          <Text variant="caption" color="textSecondary">
            {description}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { paddingHorizontal: spacing.xs },
  card: { borderRadius: radius.card, paddingHorizontal: spacing.lg },
  divider: { height: StyleSheet.hairlineWidth },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: hitSize + 8,
    paddingVertical: spacing.sm,
  },
  texts: { flex: 1, gap: spacing.xxs },
  block: { gap: spacing.md, paddingVertical: spacing.md },
});
