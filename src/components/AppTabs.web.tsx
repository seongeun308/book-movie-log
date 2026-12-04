import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { TABS } from './tabs';
import { Text } from './Text';

/**
 * 웹 — 상단 가로 메뉴 (SCREENS §5). 웹 전용 레이아웃 다듬기는 Phase 2,
 * MVP 동안은 같은 화면을 띄우는 최소한의 메뉴만.
 */
export function AppTabs() {
  const { colors } = useTheme();
  return (
    <Tabs>
      <TabList asChild>
        <View
          style={StyleSheet.flatten([
            styles.bar,
            { backgroundColor: colors.card, borderColor: colors.border },
          ])}>
          <Text variant="heading" style={styles.brand}>
            Book Movie Log
          </Text>
          {TABS.map((t) => (
            <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
              <TabButton>{t.label}</TabButton>
            </TabTrigger>
          ))}
        </View>
      </TabList>
      <TabSlot style={styles.slot} />
    </Tabs>
  );
}

function TabButton({ children, isFocused, onPress, onLongPress }: TabTriggerSlotProps) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tab}>
      <Text variant="bodyMedium" color={isFocused ? 'text' : 'textSecondary'}>
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: { marginRight: spacing.xl },
  tab: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  slot: { flex: 1 },
});
