import Constants from 'expo-constants';
import { router, Stack } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Switch } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import type { DefaultDate } from '@/domain/settings';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { FORMAT_DESC, useBackupExport } from '@/features/backup/useBackupExport';

import { accountLabel } from './accountLabel';
import { SettingsBlock, SettingsRow, SettingsSection } from './SettingsRows';
import { useSettingsModel } from './useSettingsModel';

/** 18 설정 — 아직 없는 기능(Phase 2)은 "준비 중"으로 자리만. 맨 아래 정보 묶음에 약관 · 처리방침 */
export function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { settings, session, change, confirmSignOut } = useSettingsModel();
  const backup = useBackupExport();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '설정' }} />

      <SettingsSection title="기록">
        <SettingsRow
          label="캘린더 '읽는 중' 기간 막대"
          description="읽는 중·보는 중인 기간을 월간·주간 캘린더에 막대로 이어서 보여 줘요."
          trailing={
            <Switch
              accessibilityLabel="캘린더 읽는 중 기간 막대"
              value={settings.progressBar}
              onValueChange={(v) => change({ progressBar: v })}
            />
          }
        />
        <SettingsBlock
          label="상태를 바꿀 때 기본 날짜"
          description="이미 날짜가 있는 상태는 그 날짜를 그대로 보여 줘요.">
          <Segmented<DefaultDate>
            options={[
              { value: 'today', label: '오늘' },
              { value: 'none', label: '날짜 없음' },
            ]}
            value={settings.defaultDate}
            onChange={(v) => change({ defaultDate: v })}
          />
        </SettingsBlock>
      </SettingsSection>

      <SettingsSection title="화면">
        <SettingsBlock label="테마" description="이 기기에만 적용돼요.">
          <Segmented<ThemePreference>
            options={[
              { value: 'system', label: '시스템' },
              { value: 'light', label: '라이트' },
              { value: 'dark', label: '다크' },
            ]}
            value={preference}
            onChange={setPreference}
          />
        </SettingsBlock>
        <SettingsRow label="앱 시작 화면" comingSoon />
        <SettingsRow
          label="내보내기 워터마크"
          description="이미지로 내보낼 때 아래쪽에 앱 이름을 작게 넣어요. 내보낼 때마다 바꿀 수도 있어요."
          trailing={
            <Switch
              accessibilityLabel="내보내기 워터마크"
              value={settings.exportWatermark}
              onValueChange={(v) => change({ exportWatermark: v })}
            />
          }
        />
      </SettingsSection>

      <SettingsSection title="알림">
        <SettingsRow label="읽는 중인 책 리마인드" comingSoon />
        <SettingsRow label="연말 리캡" comingSoon />
      </SettingsSection>

      <SettingsSection title="데이터">
        <SettingsRow
          label="백업 · 내보내기 (JSON)"
          description={FORMAT_DESC.json}
          onPress={backup.pending ? undefined : () => backup.run('json')}
          trailing={
            backup.pendingFormat === 'json' && backup.pending ? <ActivityIndicator /> : undefined
          }
        />
        <SettingsRow
          label="기록 표 내보내기 (CSV)"
          description={FORMAT_DESC.csv}
          onPress={backup.pending ? undefined : () => backup.run('csv')}
          trailing={
            backup.pendingFormat === 'csv' && backup.pending ? <ActivityIndicator /> : undefined
          }
        />
        <SettingsRow label="다른 앱에서 가져오기" comingSoon />
      </SettingsSection>

      <SettingsSection title="계정">
        <SettingsRow label="로그인 계정" description={accountLabel(session)} />
        <SettingsRow label="로그아웃" onPress={confirmSignOut} trailing={null} />
        <SettingsRow
          label="계정 삭제"
          destructive
          onPress={() => router.push('/settings/delete-account')}
          accessibilityHint="삭제할 내용을 확인하는 화면으로 이동해요"
        />
      </SettingsSection>

      <SettingsSection title="정보">
        <SettingsRow
          label="정보 · 데이터 출처"
          description="TMDB · 카카오 · 국립중앙도서관 · KOBIS · 위키백과"
          onPress={() => router.push('/settings/about')}
        />
        <SettingsRow label="이용약관" onPress={() => router.push('/terms')} />
        <SettingsRow label="개인정보 처리방침" onPress={() => router.push('/privacy')} />
        <SettingsRow
          label="버전"
          trailing={<Text color="textSecondary">{Constants.expoConfig?.version ?? '-'}</Text>}
        />
      </SettingsSection>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
});
