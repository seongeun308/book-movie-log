import Constants from 'expo-constants';
import { router, Stack } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';

import { Toggle } from '@/components/Toggle';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { MenuButton } from '@/components/MenuButton';
import { REMINDER_TIMES, timeLabel } from '@/domain/reminder';
import { START_TABS, type DefaultDate, type StartTab } from '@/domain/settings';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { FORMAT_DESC, useBackupExport } from '@/features/backup/useBackupExport';
import { useReminderSettings } from '@/features/reminders/useReminderSettings';

import { accountLabel } from './accountLabel';
import { SettingsBlock, SettingsRow, SettingsSection } from './SettingsRows';
import { useSettingsModel } from './useSettingsModel';

/** 18 설정 — 기록 · 화면 · 알림 · 데이터 · 계정 · 정보(약관 · 처리방침) */
export function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { settings, session, change, confirmSignOut } = useSettingsModel();
  const backup = useBackupExport();
  const reminder = useReminderSettings();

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
            <Toggle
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
        <SettingsBlock label="앱 시작 화면" description="앱을 새로 열 때 이 탭부터 보여 줘요.">
          <Segmented<StartTab>
            options={START_TABS.map((t) => ({ value: t.value, label: t.label }))}
            value={settings.startTab}
            onChange={(v) => change({ startTab: v })}
          />
        </SettingsBlock>
        <SettingsRow
          label="내보내기 워터마크"
          description="이미지로 내보낼 때 아래쪽에 앱 이름을 작게 넣어요. 내보낼 때마다 바꿀 수도 있어요."
          trailing={
            <Toggle
              accessibilityLabel="내보내기 워터마크"
              value={settings.exportWatermark}
              onValueChange={(v) => change({ exportWatermark: v })}
            />
          }
        />
      </SettingsSection>

      <SettingsSection title="알림">
        <SettingsRow
          label="읽는 중인 책 리마인드"
          description="읽는 중인 책에 3일 동안 기록이 없으면 고른 시각에 알려 드려요. 석 달 넘게 멈춘 책은 빼요."
          trailing={
            <Toggle
              accessibilityLabel="읽는 중인 책 리마인드"
              value={reminder.prefs.reading}
              onValueChange={(v) => void reminder.toggle('reading', v)}
            />
          }
        />
        {reminder.prefs.reading ? (
          <SettingsRow
            label="알림 시각"
            trailing={
              <MenuButton
                title="알림 시각"
                label={timeLabel(reminder.prefs.time)}
                options={REMINDER_TIMES.map((t) => ({ value: t, label: timeLabel(t) }))}
                value={reminder.prefs.time}
                onChange={reminder.setTime}
              />
            }
          />
        ) : null}
        <SettingsRow
          label="연말 리캡"
          description="12월 31일 저녁에 올해의 기록 리캡이 준비됐다고 알려 드려요."
          trailing={
            <Toggle
              accessibilityLabel="연말 리캡 알림"
              value={reminder.prefs.recap}
              onValueChange={(v) => void reminder.toggle('recap', v)}
            />
          }
        />
        {reminder.blocked ? (
          <SettingsRow
            label="기기 설정에서 알림이 꺼져 있어요"
            description="허용해야 알림이 와요. 눌러서 설정을 열어요."
            onPress={reminder.askOpenSettings}
          />
        ) : null}
        <SettingsRow label="올해의 기록 리캡 보기" onPress={() => router.push('/recap')} />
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
