import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

import { TABS } from './tabs';

/** iOS·Android 하단 탭 */
export function AppTabs() {
  const { colors } = useTheme();
  return (
    <NativeTabs
      tintColor={colors.text}
      backgroundColor={colors.card}
      labelStyle={{ fontFamily: fonts.sansMedium }}>
      {TABS.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name}>
          <NativeTabs.Trigger.Label>{t.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: t.sf, selected: t.sfSelected }} md={t.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
